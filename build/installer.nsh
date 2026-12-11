; NSIS installer hooks for Branesti: Zile Supravietuite
; Defaults the install path to Roaming AppData and prepares the Desktop photo export folder.

!macro preInit
  SetRegView 64
  WriteRegExpandStr HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation "$APPDATA\Branesti_Zile_Supravietuite"
  SetRegView 32
  WriteRegExpandStr HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation "$APPDATA\Branesti_Zile_Supravietuite"
!macroend

!macro customInstall
  CreateDirectory "$DESKTOP\Branesti_Poze"
  CreateDirectory "$APPDATA\branesti-zile-supravietuite"
!macroend
