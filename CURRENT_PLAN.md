# Current Plan

## Goal
Portare il progetto a una base piu vicina a una demo reale: database MySQL, ruoli applicativi, autenticazione con email, UX responsive e protezione delle aree amministrative.

## Milestones
1. Database e bootstrap
   Sforzo: M
   Stato: completato
   Attivare schema SQL idempotente, seed iniziale e connessione del backend a MySQL `testdb`.

2. Ruoli e autorizzazioni
   Sforzo: M
   Stato: completato
   Introdurre ruoli `user`, `admin`, `superadmin` nel database e applicare i permessi lato API e frontend.

3. Responsive UI
   Sforzo: M
   Stato: completato
   Rifinire layout, form e navigazione per mobile, tablet e desktop senza rompere il flusso esistente.

4. Verifica end-to-end
   Sforzo: S
   Stato: completato
   Riavviare backend e frontend, verificare registrazione, login superadmin e gestione prodotti.

## Risks
- MySQL puo contenere dati precedenti incompatibili con il nuovo schema.
- I seed devono restare idempotenti per non fallire ai riavvii.
- Il flusso frontend deve gestire correttamente utenti `user` che non possono accedere all area gestione.

## Mitigations
- Usare `CREATE TABLE IF NOT EXISTS` e insert con logica `WHERE NOT EXISTS`.
- Eseguire controlli di connessione e bootstrap all avvio.
- Limitare l area gestione con guard e verifica ruoli lato backend.
