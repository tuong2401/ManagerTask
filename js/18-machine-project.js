function projectTaskTitle(task) {
  return `<button type="button" class="task-title-btn" data-task="${escapeAttr(task.id)}"
    onclick="openTaskLocation(this.dataset.task)">${escapeHtml(task.title)}</button>`;
}

function renderMachineTaskHeading(machine, canCreate) {
  return `<div class="machine-head machine-task-heading">
    <h3>${ic("clipboard")} ${machineText("Công việc", "Task")}</h3>
    ${canCreate ? renderMachineAddActions(machine) : ""}
  </div>`;
}
