require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Document = require('./models/Document');

async function seed() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/collab-docs');
  console.log('Connected…');

  await User.deleteMany({});
  await Document.deleteMany({});

  const alice = await User.create({ name: 'Alice Chen',   email: 'alice@demo.com', password: 'password123', color: '#e74c3c' });
  const bob   = await User.create({ name: 'Bob Kumar',    email: 'bob@demo.com',   password: 'password123', color: '#3498db' });
  const carol = await User.create({ name: 'Carol Smith',  email: 'carol@demo.com', password: 'password123', color: '#2ecc71' });

  await Document.create([
    {
      title: 'Project Roadmap Q1 2025',
      owner: alice._id,
      content: { ops: [
        { insert: 'Project Roadmap Q1 2025\n', attributes: { header: 1 } },
        { insert: '\nOverview\n', attributes: { header: 2 } },
        { insert: 'This document outlines the key milestones for Q1. Collaborate freely!\n\n' },
        { insert: 'Key Goals\n', attributes: { header: 2 } },
        { insert: '• Launch new authentication system\n• Refactor database layer\n• Ship mobile app v2.0\n\n' },
        { insert: 'Timeline\n', attributes: { header: 2 } },
        { insert: 'January – February: Core development\nMarch: Testing & deployment\n' },
      ]},
      collaborators: [{ user: bob._id, permission: 'editor' }, { user: carol._id, permission: 'viewer' }],
      wordCount: 62,
      revision: 3,
    },
    {
      title: 'Meeting Notes – Team Sync',
      owner: bob._id,
      content: { ops: [
        { insert: 'Meeting Notes – Team Sync\n', attributes: { header: 1 } },
        { insert: 'Date: ', attributes: { bold: true } },
        { insert: 'January 15, 2025\n' },
        { insert: 'Attendees: ', attributes: { bold: true } },
        { insert: 'Alice, Bob, Carol\n\n' },
        { insert: 'Action Items\n', attributes: { header: 2 } },
        { insert: '[ ] Alice: Review PR #42\n[ ] Bob: Update docs\n[ ] Carol: Deploy to staging\n' },
      ]},
      collaborators: [{ user: alice._id, permission: 'editor' }],
      wordCount: 38,
      revision: 1,
    },
    {
      title: 'Technical Architecture Notes',
      owner: alice._id,
      content: { ops: [
        { insert: 'Technical Architecture\n', attributes: { header: 1 } },
        { insert: '\nThis is a private document for architecture decisions.\n\n' },
        { insert: 'Stack\n', attributes: { header: 2 } },
        { insert: 'Frontend: React + TypeScript\nBackend: Node.js + Express\nDB: MongoDB\nReal-time: Socket.IO\n' },
      ]},
      wordCount: 28,
      revision: 2,
      starred: [alice._id],
    },
  ]);

  console.log('\n✅ Seeded!\n');
  console.log('Demo accounts:');
  console.log('  alice@demo.com / password123');
  console.log('  bob@demo.com   / password123');
  console.log('  carol@demo.com / password123\n');
  process.exit(0);
}

seed().catch(e => { console.error(e); process.exit(1); });
