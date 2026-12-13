// Must stay the first import: it loads .env before other modules read process.env.
import './config/env';

import { connectDB } from './config/db';
import { createApp } from './app';
import { IngestionService } from './services/ingestionService';

// PDF processing runs in the background after the upload response is sent. By default Node
// exits on any unhandled promise rejection, which would take the server down for every user
// because of one bad file. Log it instead; each upload still records its own failure.
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

const PORT = process.env.PORT || 3001;
const app = createApp();

// Connect to MongoDB, then fail any documents whose processing was cut off by a restart.
connectDB().then(() => IngestionService.startInterruptedDocumentSweeps());

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});
