---
name: task-planner
description: Assistente per la scomposizione di task complessi in piani d'azione strutturati. Usalo quando ricevi specifiche di alto livello e devi creare una roadmap, una lista di task o una strategia architetturale.
---

# Task Planner

## Panoramica

Questa skill permette gemini AAA di trasformare requisiti vaghi o complessi in un piano di esecuzione dettagliato, seguendo un framework standardizzato per garantire completezza e fattibilità.

## Workflow di Pianificazione

Quando questa skill viene attivata, segui questo processo:

### 1. Analisi delle Specifiche
Esamina i dati forniti dall'utente per identificare:
- **Obiettivi:** Cosa deve essere costruito o risolto?
- **Vincoli:** Tecnologie, tempo, o limitazioni specifiche.
- **Assunzioni:** Cosa stiamo dando per scontato? (Se necessario, chiedi chiarimenti all'utente).

### 2. Scomposizione dei Task (WBS)
Dividi il progetto in unità di lavoro gestibili:
- Definisci le **Milestone** principali (punti di arrivo intermedi).
- Elenca i **Sub-task** atomici per ogni milestone.
- Consulta `references/planning-framework.md` per i criteri di qualità del piano.

### 3. Sequenziamento e Dipendenze
Determina l'ordine di esecuzione:
- Quali task bloccano altri task?
- Quali attività possono essere svolte in parallelo?

### 4. Valutazione dell'Impegno e Rischi
Fornisci una stima dello sforzo e identifica i potenziali intoppi:
- Usa la scala S/M/L per lo sforzo.
- Identifica almeno un rischio tecnico o logistico e proponi una mitigazione.

## Esempio di Utilizzo

**Utente:** "Voglio creare un'app per gestire la lista della spesa con React e Node.js. Deve avere autenticazione e sincronizzazione cloud."

**Risposta (attivando la skill):**
L'assistente genererà un piano strutturato con:
1. Setup ambiente (React + Express)
2. Implementazione Auth (JWT/OAuth)
3. Schema Database (User, Item, List)
4. Sincronizzazione API
5. Test e Deploy

## Risorse Disponibili

- **references/planning-framework.md**: Guida dettagliata su come strutturare ogni sezione del piano.
