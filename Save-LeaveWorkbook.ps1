[CmdletBinding()]
param(
    [Parameter(Position = 0)]
    [string]$RequestUri,
    [switch]$Register,
    [string]$SignaturePath
)

$ErrorActionPreference = 'Stop'
$leaveWorkbookPath = 'Z:\THIET_KE\TK_DIEN\Tuong\BM-NS-DX-001_V4_DON XIN NGHI PHEP.xls'
$leaveTemplateSheet = 'BM-NS-DX-001_V4'
$leaveProtocolKey = 'HKCU:\Software\Classes\managertask-leave'

function Set-LeaveCellText($Sheet, [string]$Address, [string]$Value) {
    # The leading apostrophe forces a literal value, including formula-like input.
    $Sheet.Range($Address).Value2 = "'" + $Value
}

function Format-LeaveDate([string]$Value) {
    [datetime]::ParseExact($Value, 'yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture)
}

function Set-LeaveDateParts($Sheet, [datetime]$Date, [string[]]$Addresses, [switch]$Submission) {
    $dayFormat = if ($Submission) { 'dd"日届"' } else { 'dd"日"' }
    $formats = @('yyyy"年"', 'mm"月"', $dayFormat)
    for ($index = 0; $index -lt 3; $index++) {
        $cell = $Sheet.Range($Addresses[$index])
        $cell.NumberFormat = $formats[$index]
        $cell.HorizontalAlignment = -4152
        $cell.ShrinkToFit = $true
        # Assign a numeric constant through Excel's COM string setter.
        $cell.Formula = $Date.ToOADate().ToString([Globalization.CultureInfo]::InvariantCulture)
    }
}

function Get-LeaveSheetName($Book, $Request, [datetime]$Submitted, [string]$CurrentName = '') {
    $name = ([string]$Request.employeeName -replace '[\\/:?*\[\]\x00-\x1F]', '_').Trim().Trim("'")
    $code = ([string]$Request.employeeCode -replace '[\\/:?*\[\]\x00-\x1F]', '_').Trim().Trim("'")
    if (-not $name) { $name = 'Nhan vien' }
    if (-not $code) { $code = 'MSNV' }
    if ($code.Length -gt 16) { $code = $code.Substring(0, 16) }
    $date = $Submitted.ToString('yyMMdd', [Globalization.CultureInfo]::InvariantCulture)
    $usedNames = @($Book.Sheets | ForEach-Object { $_.Name } | Where-Object { $_ -ne $CurrentName })
    for ($number = 1; ; $number++) {
        $suffix = "_${code}_${date}"
        if ($number -gt 1) { $suffix += "_$number" }
        $maxNameLength = 31 - $suffix.Length
        $shortName = $name.Substring(0, [math]::Min($name.Length, $maxNameLength)).TrimEnd()
        if ($shortName -and [char]::IsHighSurrogate($shortName[$shortName.Length - 1])) {
            $shortName = $shortName.Substring(0, $shortName.Length - 1)
        }
        $candidate = $shortName + $suffix
        if ($candidate -notin $usedNames) { return $candidate }
    }
}

function Get-LeaveWorksheet($Book, $Template, $Request, [datetime]$Submitted) {
    $existing = $null
    $requestProperty = $null
    $legacyName = 'NP-' + $Request.id
    foreach ($item in $Book.Worksheets) {
        foreach ($property in $item.CustomProperties) {
            if ($property.Name -eq 'ManagerTaskLeaveId' -and $property.Value -eq $Request.id) {
                $existing = $item
                $requestProperty = $property
                break
            }
        }
        if ($requestProperty) { break }
        if ($item.Name -eq $legacyName) { $existing = $item }
    }
    if ($existing -and $existing.Range('H17').Value2 -eq $Template.Range('H17').Value2 -and
        $existing.Range('F18').MergeArea.Address() -eq $Template.Range('F18').MergeArea.Address()) {
        $updatedName = Get-LeaveSheetName $Book $Request $Submitted $existing.Name
        if ($existing.Name -cne $updatedName) { $existing.Name = $updatedName }
        if (-not $requestProperty) {
            [void]$existing.CustomProperties.Add('ManagerTaskLeaveId', $Request.id)
        }
        return $existing
    }

    $namesBefore = @($Book.Worksheets | ForEach-Object { $_.Name })
    $Template.Copy($Template)
    $copies = @($Book.Worksheets | Where-Object { $_.Name -notin $namesBefore })
    if ($copies.Count -ne 1) { throw 'Excel không tạo được bản sao riêng của sheet mẫu.' }
    if ($existing) {
        $archiveSuffix = [guid]::NewGuid().ToString('N').Substring(0, 6)
        $existing.Name = 'Luu-' + $archiveSuffix
        if ($requestProperty) { $requestProperty.Delete() }
    }
    $copy = $copies[0]
    $copy.Name = Get-LeaveSheetName $Book $Request $Submitted
    [void]$copy.CustomProperties.Add('ManagerTaskLeaveId', $Request.id)
    return $copy
}

function Write-LeaveWorkbook($Request, [string]$WorkbookPath, [string]$ImagePath = '') {
    if ($Request.id -cnotmatch '^l[a-z0-9]{1,20}$' -or
        $Request.status -notin @('pending', 'pending_director', 'approved', 'rejected')) {
        throw 'Thông tin đơn nghỉ phép không hợp lệ.'
    }
    $types = @{
        annual = 'PHÉP NĂM'
        unpaid = 'KHÔNG LƯƠNG'
        compensatory = 'NGHỈ BÙ'
        special = 'ĐẶC BIỆT'
    }
    if (-not $types.ContainsKey([string]$Request.leaveType) -or
        [double]$Request.dayCount -le 0 -or [string]$Request.lunch -notin @('yes', 'no')) {
        throw 'Loại nghỉ, số ngày hoặc cơm trưa không hợp lệ.'
    }
    $submitted = Format-LeaveDate $Request.submittedDate
    $from = Format-LeaveDate $Request.fromDate
    $to = Format-LeaveDate $Request.toDate
    if ($to -lt $from) { throw 'Ngày kết thúc nghỉ phải từ ngày bắt đầu trở đi.' }
    foreach ($value in @($Request.fromTime, $Request.toTime)) {
        if ($value -and $value -notmatch '^(?:[01]\d|2[0-3]):[0-5]\d$') { throw 'Giờ nghỉ không hợp lệ.' }
    }
    if (-not (Test-Path -LiteralPath $WorkbookPath -PathType Leaf)) { throw 'Không truy cập được file đơn nghỉ phép trên ổ Z:.' }
    $signatureReady = $Request.status -eq 'approved' -and $ImagePath -and
        [IO.Path]::GetExtension($ImagePath) -in @('.png', '.jpg', '.jpeg') -and
        (Test-Path -LiteralPath $ImagePath -PathType Leaf)
    $excel = New-Object -ComObject Excel.Application
    $book = $null
    try {
        $excel.AutomationSecurity = 3
        $excel.DisplayAlerts = $false
        $book = $excel.Workbooks.Open($WorkbookPath, 0, $false)
        if ($book.ReadOnly) { throw 'File Excel đang mở hoặc bạn chưa có quyền ghi. Đóng file rồi thử lại.' }
        $template = $book.Worksheets.Item($leaveTemplateSheet)
        $sheet = Get-LeaveWorksheet $book $template $Request $submitted
        $fromTime = if ($Request.fromTime) { $Request.fromTime } else { '—' }
        $toTime = if ($Request.toTime) { $Request.toTime } else { '—' }
        $lunch = if ($Request.lunch -eq 'yes') { 'Có / 要' } else { 'Không / 不要' }
        $fields = @{
            B7 = '社員№: ' + $Request.employeeCode
            F7 = '氏名: ' + $Request.employeeName
            B9 = '部門: ' + $Request.departmentName
            F9 = 'グループ: ' + $Request.team
            C11 = $template.Range('C11').Value2 -replace '\.{2,}.*$', ''
            C13 = $template.Range('C13').Value2 -replace '\.{2,}.*$', ''
            H11 = 'Số ngày nghỉ / 日間: ' + $Request.dayCount
            H12 = '(Từ / 自: ' + $fromTime + ')'
            H13 = '(Đến / 至: ' + $toTime + ')'
            H14 = 'Cơm trưa / 昼食: ' + $lunch
            B15 = 'Lí do / 理由: ' + $Request.reason
        }
        foreach ($address in $fields.Keys) { Set-LeaveCellText $sheet $address $fields[$address] }

        $heading = [string]$template.Range('A4').Value2
        $selectedType = $types[$Request.leaveType]
        $start = $heading.IndexOf($selectedType, [StringComparison]::OrdinalIgnoreCase)
        if ($start -lt 0) { throw 'Không tìm thấy loại nghỉ trong tiêu đề của sheet mẫu.' }
        Set-LeaveCellText $sheet 'A4' $heading
        $title = $sheet.Range('A4')
        $title.Font.Underline = -4142
        $title.Characters($start + 1, $selectedType.Length).Font.Underline = 2

        # Align the year, month and day to the template's fixed columns.
        Set-LeaveDateParts $sheet $submitted @('E5', 'F5', 'G5') -Submission
        Set-LeaveDateParts $sheet $from @('D11', 'E11', 'F11')
        Set-LeaveDateParts $sheet $to @('D13', 'E13', 'F13')

        $shapeName = 'ManagerTask_ApprovalSignature'
        $signatureExists = $false
        for ($index = $sheet.Shapes.Count; $index -ge 1; $index--) {
            $shape = $sheet.Shapes.Item($index)
            if ($shape.Name -ne $shapeName) { continue }
            if ($signatureReady -or $Request.status -ne 'approved') { $shape.Delete() }
            else { $signatureExists = $true }
        }
        if ($signatureReady) {
            Set-LeaveSignature $sheet $ImagePath $shapeName
            $signatureExists = $true
        }
        $sheet.Visible = -1
        $sheet.Activate()
        $book.Save()
        return [pscustomobject]@{ SheetName = $sheet.Name; Signed = $signatureExists }
    } finally {
        if ($book) { $book.Close($false) }
        $excel.Quit()
    }
}

function Set-LeaveSignature($Sheet, [string]$ImagePath, [string]$ShapeName) {
    $area = $Sheet.Range('F18:G18')
    $availableHeight = $area.Height - 18.0
    $shape = $Sheet.Shapes.AddPicture($ImagePath, 0, -1, $area.Left, $area.Top, -1, -1)
    $shape.Name = $ShapeName
    $shape.LockAspectRatio = -1
    # Keep the scale fractional for large PNGs. Reserve the bottom line for the date.
    $scale = [math]::Min([double](($area.Width - 8.0) / $shape.Width), [double](($availableHeight - 6.0) / $shape.Height))
    $shape.Width = [single]($shape.Width * $scale)
    $shape.Left = [single]($area.Left + ($area.Width - $shape.Width) / 2)
    $shape.Top = [single]($area.Top + ($availableHeight - $shape.Height) / 2)
    $shape.Visible = -1
    $shape.DrawingObject.PrintObject = $true
    if ($shape.Width -lt 1 -or $shape.Height -lt 1) { throw 'Ảnh chữ ký có kích thước không hợp lệ.' }
}

function Show-LeavePrintDialog([string]$Id, [string]$WorkbookPath) {
    if (-not (Test-Path -LiteralPath $WorkbookPath -PathType Leaf)) { throw 'Không truy cập được file đơn nghỉ phép trên ổ Z:.' }
    $excel = New-Object -ComObject Excel.Application
    $book = $null
    try {
        $excel.AutomationSecurity = 3
        $excel.DisplayAlerts = $false
        $book = $excel.Workbooks.Open($WorkbookPath, 0, $true)
        $sheet = $null
        $legacySheet = $null
        foreach ($item in $book.Worksheets) {
            if ($item.Name -eq ('NP-' + $Id)) { $legacySheet = $item }
            foreach ($property in $item.CustomProperties) {
                if ($property.Name -eq 'ManagerTaskLeaveId' -and $property.Value -eq $Id) {
                    $sheet = $item
                    break
                }
            }
            if ($sheet) { break }
        }
        if (-not $sheet) { $sheet = $legacySheet }
        if (-not $sheet) { throw 'Chưa tìm thấy sheet của đơn này trong Excel. Hãy lưu đơn vào Excel rồi thử in lại.' }
        $sheet.Select($true)
        $excel.Visible = $true
        $printDialog = $excel.Dialogs.Item(8) # xlDialogPrint
        [void]$printDialog.Show()
    } finally {
        try {
            if ($book) { $book.Close($false) }
        } finally {
            $excel.Quit()
        }
    }
}

if ($Register -and -not $RequestUri) {
    $commandKey = "$leaveProtocolKey\shell\open\command"
    $powershellPath = Join-Path ([Environment]::GetFolderPath('System')) 'WindowsPowerShell\v1.0\powershell.exe'
    $handler = '"{0}" -NoProfile -ExecutionPolicy RemoteSigned -WindowStyle Hidden -File "{1}" "%1"' -f $powershellPath, $PSCommandPath
    foreach ($key in @($leaveProtocolKey, "$leaveProtocolKey\shell", "$leaveProtocolKey\shell\open", $commandKey)) {
        if (-not (Test-Path -LiteralPath $key)) { New-Item -Path $key | Out-Null }
    }
    Set-Item -LiteralPath $leaveProtocolKey -Value 'URL:ManagerTask Leave Workbook'
    New-ItemProperty -LiteralPath $leaveProtocolKey -Name 'URL Protocol' -Value '' -PropertyType String -Force | Out-Null
    Set-Item -LiteralPath $commandKey -Value $handler
    if ($SignaturePath) {
        New-ItemProperty -LiteralPath $leaveProtocolKey -Name 'SignaturePath' -Value $SignaturePath -PropertyType String -Force | Out-Null
    }
    Write-Output 'Đã đăng ký tiện ích lưu đơn nghỉ phép cho tài khoản Windows hiện tại.'
}

if ($RequestUri) {
    Add-Type -AssemblyName System.Windows.Forms
    try {
        if ($RequestUri -cmatch '^managertask-leave://print/(?<id>l[a-z0-9]{1,20})$') {
            Show-LeavePrintDialog $Matches.id $leaveWorkbookPath
            exit
        }
        if ($RequestUri -cnotmatch '^managertask-leave://save/(?<payload>[A-Za-z0-9_-]{12,7000})$') { exit 1 }
        $encoded = $Matches.payload.Replace('-', '+').Replace('_', '/')
        $encoded = $encoded.PadRight(([int][math]::Ceiling($encoded.Length / 4.0) * 4), '=')
        $payload = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($encoded)) | ConvertFrom-Json
        $signedImage = [Microsoft.Win32.Registry]::GetValue(
            'HKEY_CURRENT_USER\Software\Classes\managertask-leave', 'SignaturePath', ''
        )
        if ($payload.status -eq 'approved' -and $signedImage) {
            $message = 'Lưu đơn và chèn chữ ký đã cấu hình?' + [Environment]::NewLine + $payload.employeeName
            $choice = [System.Windows.Forms.MessageBox]::Show($message, 'ManagerTask', 'YesNo', 'Question', 'Button2')
            if ($choice -ne 'Yes') { exit }
        }
        $result = Write-LeaveWorkbook $payload $leaveWorkbookPath $signedImage
        $message = 'Đã lưu đơn vào sheet ' + $result.SheetName + '.'
        if ($payload.status -eq 'approved' -and -not $result.Signed) {
            $message += [Environment]::NewLine + 'Chưa có ảnh chữ ký để chèn vào F18:G18.'
        }
        [void][System.Windows.Forms.MessageBox]::Show($message, 'ManagerTask', 'OK', 'Information')
    } catch {
        [void][System.Windows.Forms.MessageBox]::Show($_.Exception.Message, 'ManagerTask', 'OK', 'Error')
        exit 1
    }
}
