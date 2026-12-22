' Lanzador silencioso del Panel CH (sin ventana de consola)
Dim sh, fso, ps
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
ps = fso.BuildPath(fso.GetParentFolderName(WScript.ScriptFullName), "abrir_panel.ps1")
sh.Run "powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & ps & """", 0, False
