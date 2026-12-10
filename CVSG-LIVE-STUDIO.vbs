Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
root = fso.GetParentFolderName(WScript.ScriptFullName)
sh.CurrentDirectory = root
On Error Resume Next
sh.Run "node.exe """ & root & "\lan-pilot\studio-manager.mjs"" --webrtc", 0, False
If Err.Number <> 0 Then
  MsgBox "Cannot start CVSG Studio. Install Node.js 22+ or run START-STUDIO.bat.", 16, "CVSG Live Studio"
  WScript.Quit 1
End If
On Error GoTo 0
WScript.Sleep 1200
sh.Run "http://127.0.0.1:8790/webrtc", 1, False
