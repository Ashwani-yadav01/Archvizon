const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Only clean automatically on Windows where OneDrive reparse points trigger EINVAL in Next.js recursiveDelete.
if (process.platform !== 'win32') {
  process.exit(0);
}

const nextDir = path.join(process.cwd(), '.next');

if (fs.existsSync(nextDir)) {
  execSync('cmd /c if exist .next rmdir /s /q .next', { stdio: 'inherit' });
}
