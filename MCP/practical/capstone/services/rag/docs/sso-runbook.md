# SSO runbook

## Symptom: 504 after 30 seconds on login

1. Check identity provider status page.
2. Verify SAML clock skew less than 5 minutes on app servers.
3. Search tickets for duplicate incidents; link to parent if Sev1.

## Known issue TCK-101

Login timeout on SSO — open investigation with IdP team.