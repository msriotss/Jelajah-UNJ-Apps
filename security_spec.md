# Spesifikasi Keamanan Firestore — Jelajah UNJ

## 1. Data Invariants

1. **PII Isolation (`komasan`)**: Dokumen `komasan` dapat berisi `nama` dan `kontak` (PII opsional). Pengguna non-admin hanya dapat membaca dokumen `komasan` miliknya sendiri (`authorUid == request.auth.uid`), tidak dapat membaca atau melakukan `list` atas masukan pengguna lain.
2. **Identity Integrity (`komasan`)**: Setiap dokumen `komasan` yang dibuat harus menyertakan `authorUid == request.auth.uid` dari pengguna terautentikasi dengan email terverifikasi (`email_verified == true`), dan `authorUid` bersifat immutable setelah dibuat.
3. **Initial State & Temporal Integrity**: Masukan `komasan` baru harus berstatus `'baru'`, `catatanAdmin == null`, serta menggunakan `request.time` untuk `createdAt` dan `updatedAt`.
4. **Admin-Only Campus Data Writes**: Hanya admin terverifikasi (`isAdmin()`, yaitu email admin terverifikasi atau dokumen `/admins/{uid}`) yang dapat membuat, mengubah, atau menghapus `calibrated_locations`, `bubbleNotes`, `config/walkGraph`, dan `konfigurasi/gps`, serta memperbarui status/menghapus `komasan`.
5. **Privilege Escalation Prevention**: Klien tidak boleh membuat, mengubah, atau menghapus dokumen `/admins/{uid}`.
6. **Path & Size Hardening**: Seluruh ID dokumen dibatasi maksimal 128 karakter dengan pola `^[a-zA-Z0-9_\-]+$`, dan setiap string/array memiliki batas ukuran eksplisit.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)

1. Unauthenticated `create` on `/komasan/entry1` (no `request.auth`).
2. Unverified email (`email_verified: false`) `create` on `/komasan/entry2`.
3. Identity spoofing: `create` on `/komasan/entry3` with `authorUid` set to another user's UID.
4. State shortcutting: `create` on `/komasan/entry4` with `status: "ditindaklanjuti"` or non-null `catatanAdmin`.
5. Shadow field / Ghost key: `create` on `/komasan/entry5` with extra field `isVerified: true`.
6. Timestamp spoofing: `create` on `/komasan/entry6` with client string `createdAt` instead of `request.time`.
7. PII scraping: non-admin `get` or `list` on `/komasan` belonging to another `authorUid`.
8. Non-admin `update` on `/komasan/entry1` attempting to set `status` or `catatanAdmin`.
9. Non-admin `create` or `update` on `/calibrated_locations/sfd-tower-a-ft`.
10. Non-admin `update` on `/bubbleNotes/sfd-tower-a-ft` or `/konfigurasi/gps` or `/config/walkGraph`.
11. Self-assigned admin role: user writing `/admins/{ownUid}` with `{ role: "admin" }`.
12. Resource poisoning: invalid document ID (`../bad` or >128 chars) or `pesan` > 500 chars on `/komasan`.
