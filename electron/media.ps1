[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
Add-Type @"
using System;
using System.Threading.Tasks;
public static class IslandMediaInput {
  public static Task<string> Read() { return Task.Run(() => Console.ReadLine()); }
}
"@
$managerType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
$propertiesType = [Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties,Windows.Media.Control,ContentType=WindowsRuntime]
$streamType = [Windows.Storage.Streams.IRandomAccessStreamWithContentType,Windows.Storage.Streams,ContentType=WindowsRuntime]
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethodDefinition -and $_.GetParameters().Length -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' } | Select-Object -First 1
function Wait-Operation($operation,$type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null,@($operation))
  if (!$task.Wait(3000)) {throw 'Media operation timed out'}
  $task.Result
}
$manager = Wait-Operation ($managerType::RequestAsync()) $managerType
$inputTask = [IslandMediaInput]::Read()
$last = ''
$coverKey = ''
$cover = $null
while ($true) {
  if ($inputTask.Wait(1200)) {
    $command = $inputTask.Result
    if ($null -eq $command) {break}
    $inputTask = [IslandMediaInput]::Read()
  } else {$command = ''}
  try {
    $session = $manager.GetCurrentSession()
    $data = $null
    if ($session) {
      switch ($command) {
        'toggle' {$null = Wait-Operation ($session.TryTogglePlayPauseAsync()) ([bool])}
        'next' {$null = Wait-Operation ($session.TrySkipNextAsync()) ([bool])}
        'previous' {$null = Wait-Operation ($session.TrySkipPreviousAsync()) ([bool])}
        {$_ -match '^seek:[0-9]{1,10}$'} {$null = Wait-Operation ($session.TryChangePlaybackPositionAsync(([long]$command.Substring(5))*10000)) ([bool])}
      }
      $media = Wait-Operation ($session.TryGetMediaPropertiesAsync()) $propertiesType
      $info = $session.GetPlaybackInfo()
      $time = $session.GetTimelineProperties()
      $key = "$($session.SourceAppUserModelId)|$($media.Title)|$($media.Artist)|$($media.AlbumTitle)"
      if ($key -ne $coverKey) {
        $coverKey = $key
        $cover = $null
        if ($media.Thumbnail) {
          try {
            $native = Wait-Operation ($media.Thumbnail.OpenReadAsync()) $streamType
            $readMethod = [System.IO.WindowsRuntimeStreamExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsStreamForRead' -and $_.GetParameters().Length -eq 1 } | Select-Object -First 1
            $stream = $readMethod.Invoke($null,@($native))
            try {
              if ($stream.Length -le 1048576) {
                $memory = [IO.MemoryStream]::new()
                $stream.CopyTo($memory)
                                $bytes = $memory.ToArray()
                if ($bytes.Length -ge 12) {
                  $mime = switch -Regex ([BitConverter]::ToString($bytes,0,12)) {
                    '^89-50-4E-47' {'image/png';break}
                    '^FF-D8-FF' {'image/jpeg';break}
                    '^52-49-46-46-..-..-..-..-57-45-42-50' {'image/webp';break}
                  }
                  if ($mime) {$cover = 'data:' + $mime + ';base64,' + [Convert]::ToBase64String($bytes)}
                }
                $memory.Dispose()
              }
            } finally {$stream.Dispose()}
          } catch {}
        }
      }
      if ($media.Title) {
        $data = @{title=$media.Title;artist=$media.Artist;cover=$cover;playing=($info.PlaybackStatus.ToString() -eq 'Playing');position=$time.Position.TotalMilliseconds;duration=$time.EndTime.TotalMilliseconds;at=$time.LastUpdatedTime.ToUnixTimeMilliseconds();next=$info.Controls.IsNextEnabled;previous=$info.Controls.IsPreviousEnabled;toggle=($info.Controls.IsPlayPauseToggleEnabled -or $info.Controls.IsPlayEnabled -or $info.Controls.IsPauseEnabled);seek=$info.Controls.IsPlaybackPositionEnabled}
      }
    } else {$coverKey='';$cover=$null}
    $json = ConvertTo-Json -InputObject $data -Compress
    if ($json -ne $last) {[Console]::WriteLine($json);$last=$json}
  } catch {
    if ($last -ne 'null') {[Console]::WriteLine('null');$last='null'}
  }
}


