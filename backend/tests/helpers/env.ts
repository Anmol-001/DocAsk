// Imported first by every test file: imports are evaluated before a file's own statements,
// so environment set-up has to live in its own module.
import mongoose from 'mongoose';

process.env.JWT_SECRET = 'test-secret';
process.env.GEMINI_API_KEY = process.env.GEMINI_API_KEY || 'test-key';
delete process.env.TRUST_PROXY;

// No database in tests: any query that isn't stubbed should fail at once instead of
// waiting 10 seconds for a connection.
mongoose.set('bufferCommands', false);
