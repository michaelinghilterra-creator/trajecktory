# Mode: tracker — Applications Tracker

Read and display `data/applications.md`.

**Tracker format:**
```markdown
| # | Date | Company | Role | Score | Status | PDF | Report |
```

Statuses (`templates/states.yml` is the source of truth): `Evaluated` → `Applied` → `Phone Screen` → `1st Interview` → `2nd Interview` → `3rd Interview` → `Offer`, or a close: `Rejected`, `No Response`, `Passed`

- `Applied` = the candidate sent their application
- A reply from the company with nothing booked is not a status: the role stays `Applied` and the message is logged on the person
- `Passed` = the candidate is out, with the reason in the notes tag (`[passed: skip]`, `not_a_fit`, `posting_closed` and so on)

If the user asks to update a status, run `node agent-edit.mjs application`. Never edit the row by hand.

Also display statistics:
- Total applications
- By status
- Average score
- % with PDF generated
- % with report generated
