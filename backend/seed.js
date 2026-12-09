require('dotenv').config();
const fs = require('fs');
const path = require('path');
const connectDB = require('./config/db');
const User = require('./models/User');
const File = require('./models/File');
const FileHash = require('./models/FileHash');
const VerificationHistory = require('./models/VerificationHistory');
const ActivityLog = require('./models/ActivityLog');
const SecurityAlert = require('./models/SecurityAlert');
const SystemSettings = require('./models/SystemSettings');
const { calculateFileSHA256 } = require('./utils/hash');
const { UPLOAD_DIR } = require('./middleware/upload');

const seedDatabase = async () => {
  await connectDB();
  console.log('[Seed] Initializing sample data...');

  await SystemSettings.getGlobal();

  const ensureUser = async ({ name, email, password, role }) => {
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({ name, email, password, role, isActive: true });
      console.log(`[Seed] Created user: ${email} (${role})`);
    }
    return user;
  };

  const admin = await ensureUser({
    name: 'Dr. Elena Vance (Admin)',
    email: 'admin@aegisfim.local',
    password: 'Admin@1234',
    role: 'admin',
  });

  const analyst = await ensureUser({
    name: 'Marcus Chen (Analyst)',
    email: 'analyst@aegisfim.local',
    password: 'Analyst@1234',
    role: 'analyst',
  });

  await ensureUser({
    name: 'Priya Nair (Auditor)',
    email: 'viewer@aegisfim.local',
    password: 'Viewer@1234',
    role: 'viewer',
  });

  const existingFiles = await File.countDocuments();
  if (existingFiles === 0) {
    const samples = [
      {
        originalName: 'security-policy-v2.txt',
        content: 'AEGISFIM CORPORATE SECURITY POLICY v2.0\nAll endpoints must enforce SHA-256 verification.\n',
        owner: admin,
        tamperAfter: false,
      },
      {
        originalName: 'firewall-baseline-rules.txt',
        content: 'ALLOW TCP 443 INBOUND\nDENY ALL UNTRUSTED PORTS\nENABLE TLS 1.3 STRICT\n',
        owner: analyst,
        tamperAfter: false,
      },
      {
        originalName: 'incident-response-playbook.txt',
        content: 'STEP 1: ISOLATE HOST\nSTEP 2: CAPTURE HASHES\nSTEP 3: ESCALATE TO SOC\n',
        owner: admin,
        tamperAfter: true,
      },
    ];

    for (const s of samples) {
      const storedName = `seed-${Date.now()}-${s.originalName}`;
      const fullPath = path.join(UPLOAD_DIR, storedName);
      fs.writeFileSync(fullPath, s.content, 'utf8');
      const originalHash = await calculateFileSHA256(fullPath);

      let currentHash = originalHash;
      let status = 'VERIFIED';

      if (s.tamperAfter) {
        fs.appendFileSync(fullPath, '\n# UNAUTHORIZED MODIFICATION APPENDED DURING SEED DEMO\n', 'utf8');
        currentHash = await calculateFileSHA256(fullPath);
        status = 'MODIFIED';
      }

      const stat = fs.statSync(fullPath);
      const fileDoc = await File.create({
        originalName: s.originalName,
        storedName,
        filePath: fullPath,
        mimeType: 'text/plain',
        extension: '.txt',
        size: stat.size,
        uploadedBy: s.owner._id,
        currentHash,
        status,
        lastCheckedAt: new Date(),
        description: s.tamperAfter
          ? 'Seeded sample file demonstrating real SHA-256 modification detection.'
          : 'Seeded baseline security document.',
      });

      await FileHash.create({
        file: fileDoc._id,
        originalHash,
        algorithm: 'SHA-256',
        recordedBy: s.owner._id,
      });

      await VerificationHistory.create({
        file: fileDoc._id,
        verifiedBy: s.owner._id,
        expectedHash: originalHash,
        actualHash: currentHash,
        status,
        source: 'STORED_FILE_SCAN',
        notes: s.tamperAfter
          ? 'Seeded tampering simulation: file content altered after baseline capture.'
          : 'Seeded baseline verification passed.',
      });

      await ActivityLog.create({
        user: s.owner._id,
        userName: s.owner.name,
        userEmail: s.owner.email,
        action: 'FILE_UPLOAD',
        targetType: 'FILE',
        targetId: String(fileDoc._id),
        targetName: fileDoc.originalName,
        details: { seeded: true, sha256: originalHash },
        ipAddress: '127.0.0.1',
        status: 'SUCCESS',
      });

      if (s.tamperAfter) {
        await ActivityLog.create({
          user: analyst._id,
          userName: analyst.name,
          userEmail: analyst.email,
          action: 'FILE_MODIFIED',
          targetType: 'FILE',
          targetId: String(fileDoc._id),
          targetName: fileDoc.originalName,
          details: { expectedHash: originalHash, actualHash: currentHash, seeded: true },
          ipAddress: '127.0.0.1',
          status: 'FAILURE',
        });

        await SecurityAlert.create({
          title: `File Modification Detected: ${fileDoc.originalName}`,
          message: `Seeded integrity mismatch detected on "${fileDoc.originalName}". Baseline SHA-256 does not match current file digest.`,
          type: 'FILE_MODIFIED',
          riskLevel: 'HIGH',
          file: fileDoc._id,
          relatedUser: analyst._id,
          metadata: { expectedHash: originalHash, actualHash: currentHash },
        });
      }
    }
    console.log('[Seed] Created 3 sample monitored files with genuine SHA-256 hashes.');
  }

  console.log('[Seed] Done!');
  console.log('----------------------------------------------');
  console.log('Seeded Demo Accounts:');
  console.log('  Admin   : admin@aegisfim.local   / Admin@1234');
  console.log('  Analyst : analyst@aegisfim.local / Analyst@1234');
  console.log('  Viewer  : viewer@aegisfim.local  / Viewer@1234');
  console.log('----------------------------------------------');
  process.exit(0);
};

seedDatabase().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
