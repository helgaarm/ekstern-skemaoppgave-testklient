import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { validateResource } from '../server/fhir.js';
import { businessIdentifier } from '../shared/task.js';

test('eksempelkoden kan kjøres lokalt og gir en ekstern skjemaoppgave', () => {
  const path = fileURLToPath(new URL('../docs/examples/build-external-form-task.js', import.meta.url));
  const output = execFileSync(process.execPath, [path], { encoding: 'utf8' });
  const task = JSON.parse(output);
  assert.equal(task.resourceType, 'Task');
  assert.deepEqual(task.focus, { type: 'Questionnaire' });
  assert.equal(new URL(task.instantiatesUri).hostname, 'skjema.example.invalid');
  assert.equal(task.owner.identifier.value, '00000000000');
  assert.equal(businessIdentifier(task), 'a12ddff2-5dc5-4eb3-8f20-76cc180e2135');
  assert.deepEqual(validateResource(task).filter(i => i.severity === 'error'), []);
});
