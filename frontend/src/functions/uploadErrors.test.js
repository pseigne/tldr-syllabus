import test from 'node:test';
import assert from 'node:assert/strict';
import { uploadErrorMessage, isNetworkFailure } from './uploadErrors.js';
test('network errors and quota resets remain distinct from busy errors', () => {
    assert.equal(isNetworkFailure(new TypeError('Failed to fetch')), true);
    assert.equal(isNetworkFailure(Object.assign(new Error('timeout'), { name: 'TimeoutError' })), false);
    assert.match(uploadErrorMessage(429, { code: 'quota', error: 'Daily limit.', reset_at: '2026-10-25T00:00:00Z' }, { locale: 'en-US', timeZone: 'America/New_York' }), /8:00 PM/);
    assert.equal(uploadErrorMessage(429, { code: 'busy', error: 'Busy.' }), 'Busy.');
});
