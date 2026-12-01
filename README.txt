SINAL ARCHIVES — starter source project

This is a functional starter, not a production-certified archive system.

Includes:
- Offline SQLite dossier storage
- FR/AR interface
- PIN gate stored with Expo SecureStore
- Dossier create/edit/delete
- Search and inventory
- Movement registration
- Retention-year indicator and manual disposal status tracking
- JSON backup export
- Operation log

Important limitations:
- The disposal module records status only. It does not authorize destruction.
- JSON backup is NOT encrypted in this starter.
- SQLite database encryption at rest is NOT enabled.
- PIN gate is not a substitute for device security or a security audit.
- Test only with fictitious data. Do not enter confidential SINAL records.
- For a real APK, use an EAS development/production build; Expo Snack preview is not an APK.
