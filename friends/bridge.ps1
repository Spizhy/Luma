param([ValidateSet("claude","antigravity")]$Provider)
$ErrorActionPreference = 'Stop'
try {
  $data = [Console]::In.ReadToEnd() | ConvertFrom-Json
  $event = $data.hook_event_name
  if (!$event) { $event = $data.hookEventName }
  $id = $data.session_id
  if (!$id) { $id = $data.conversationId }
  $tool = $data.tool_name
  if (!$tool) { $tool = $data.toolCall.name }
  if (!$tool) { $tool = $data.toolUse.name }
  $message = @{id=$id;event=$event;tool=$tool;project=[IO.Path]::GetFileName([string]$data.cwd);failed=[bool]$data.error}
  if ($event -eq 'Stop') { $message.answer = $data.last_assistant_message }
  $pipe = [IO.Pipes.NamedPipeClientStream]::new('.', "island-$Provider-$([System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value)", [IO.Pipes.PipeDirection]::Out)
  $pipe.Connect(80)
  $bytes = [Text.Encoding]::UTF8.GetBytes(($message | ConvertTo-Json -Compress))
  $pipe.Write($bytes,0,$bytes.Length)
} catch {} finally { if ($pipe) {$pipe.Dispose()} }
[Console]::WriteLine('{}')
exit 0
