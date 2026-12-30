param(
    [Parameter(Position = 0)]
    [string]$FolderUri,
    [switch]$Register
)

$ErrorActionPreference = 'Stop'

if ($Register) {
    $protocolKey = 'HKCU:\Software\Classes\managertask-folder'
    $commandKey = "$protocolKey\shell\open\command"
    $powershellPath = Join-Path ([Environment]::GetFolderPath('System')) 'WindowsPowerShell\v1.0\powershell.exe'
    $handler = '"{0}" -NoProfile -ExecutionPolicy RemoteSigned -WindowStyle Hidden -File "{1}" "%1"' -f $powershellPath, $PSCommandPath
    foreach ($key in @($protocolKey, "$protocolKey\shell", "$protocolKey\shell\open", $commandKey)) {
        if (-not (Test-Path -LiteralPath $key)) { New-Item -Path $key | Out-Null }
    }
    Set-Item -LiteralPath $protocolKey -Value 'URL:ManagerTask Folder'
    New-ItemProperty -LiteralPath $protocolKey -Name 'URL Protocol' -Value '' -PropertyType String -Force | Out-Null
    Set-Item -LiteralPath $commandKey -Value $handler
    Write-Output 'ManagerTask File Explorer integration registered for this Windows user.'
    exit
}

if ($FolderUri -notmatch '^managertask-folder://open/(?<path>(?:[0-9a-f]{2}){3,4096})$') { exit 1 }
$encodedPath = $Matches.path
$bytes = [byte[]]::new($encodedPath.Length / 2)
for ($index = 0; $index -lt $bytes.Length; $index++) {
    $bytes[$index] = [Convert]::ToByte($encodedPath.Substring($index * 2, 2), 16)
}
$folderPath = [Text.Encoding]::UTF8.GetString($bytes)
if ($folderPath -notmatch '^[a-zA-Z]:\\[^<>:"|?*/\x00-\x1F]*$') { exit 1 }

$isFile = Test-Path -LiteralPath $folderPath -PathType Leaf
if (-not $isFile -and -not (Test-Path -LiteralPath $folderPath -PathType Container)) {
    Add-Type -AssemblyName System.Windows.Forms
    $message = 'File or folder unavailable. Check that the network drive is connected.' + [Environment]::NewLine + $folderPath
    [void][System.Windows.Forms.MessageBox]::Show($message, 'ManagerTask', 'OK', 'Warning')
    exit 1
}

$explorerPath = Join-Path ([Environment]::GetFolderPath('Windows')) 'explorer.exe'
$explorerArgument = '"{0}"' -f $folderPath.TrimEnd('\')
if ($explorerArgument -match '^"[a-zA-Z]:"$') { $explorerArgument = $folderPath }

# Only document types are opened directly. Any other file is just selected in File Explorer, never run.
$documentTypes = '.xlsx', '.xlsm', '.xlsb', '.xls', '.csv', '.pdf', '.docx', '.doc'
if ($isFile) {
    if ($documentTypes -contains [IO.Path]::GetExtension($folderPath)) {
        try {
            Invoke-Item -LiteralPath $folderPath
            exit
        } catch { }
    }
    $explorerArgument = '/select,"{0}"' -f $folderPath
}
Start-Process -FilePath $explorerPath -ArgumentList $explorerArgument
