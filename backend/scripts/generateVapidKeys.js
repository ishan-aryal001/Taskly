// Prints a fresh pair of VAPID keys for Web Push notifications.
// Run:  npm run generate-keys   then paste the two lines into backend/.env
const webpush = require('web-push');
const keys = webpush.generateVAPIDKeys();
console.log('\nCopy these two lines into backend/.env:\n');
console.log('VAPID_PUBLIC_KEY=' + keys.publicKey);
console.log('VAPID_PRIVATE_KEY=' + keys.privateKey + '\n');
