-- Remove rows created while testing the production deploy.
DELETE FROM questions WHERE asker = 'QA';
DELETE FROM briefings;
