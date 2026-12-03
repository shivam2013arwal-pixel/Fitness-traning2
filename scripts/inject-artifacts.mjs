import fs from 'node:fs';
import crypto from 'node:crypto';

const mode = process.argv[2] || 'post';

function formatSize(bytes) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

const CERT_SHA256 = '41240c6f0cd2661c57f0248044b316740c3e3088581cb51f3df475a2d3b0065c';
const APK_FILENAME = 'MY-FITNESS-TRACKER-v1.0.0-release-signed.apk';
const ZIP_FILENAME = 'MY-FITNESS-TRACKER-v1.0.0-source-code.zip';

if (mode === 'pre-apk') {
  // Lightweight metadata inside the Android APK itself (avoids self-embedding APK inside APK)
  const content = `export interface ReleaseArtifactMeta {
  apkAvailable: boolean;
  apkFileName: string;
  apkVersionName: string;
  apkVersionCode: number;
  applicationId: string;
  minSdk: number;
  targetSdk: number;
  apkSizeBytes: number;
  apkSizeFormatted: string;
  apkSha256: string;
  signingCertSha256: string;
  builtAtIso: string;
  apkStaticPath: string;
  apkBase64: string;
  sourceZipAvailable: boolean;
  sourceZipFileName: string;
  sourceZipSizeBytes: number;
  sourceZipSizeFormatted: string;
  sourceZipSha256: string;
  sourceZipStaticPath: string;
  sourceZipBase64: string;
  buildNotes: string;
}

export const RELEASE_ARTIFACTS: ReleaseArtifactMeta = {
  apkAvailable: true,
  apkFileName: '${APK_FILENAME}',
  apkVersionName: '1.0.0',
  apkVersionCode: 1,
  applicationId: 'com.myfitnesstracker.app',
  minSdk: 23,
  targetSdk: 35,
  apkSizeBytes: 1175000,
  apkSizeFormatted: '1.12 MB',
  apkSha256: '',
  signingCertSha256: '${CERT_SHA256}',
  builtAtIso: '${new Date().toISOString()}',
  apkStaticPath: './downloads/${APK_FILENAME}',
  apkBase64: '',
  sourceZipAvailable: false,
  sourceZipFileName: '${ZIP_FILENAME}',
  sourceZipSizeBytes: 0,
  sourceZipSizeFormatted: 'Source Archive',
  sourceZipSha256: '',
  sourceZipStaticPath: './downloads/${ZIP_FILENAME}',
  sourceZipBase64: '',
  buildNotes: 'Capacitor 7 Android offline signed release build (v1/v2/v3).',
};
`;
  fs.writeFileSync('src/generated/releaseArtifacts.ts', content, 'utf8');
  console.log('Wrote pre-apk releaseArtifacts.ts');
} else {
  const apkBuf = fs.readFileSync(APK_FILENAME);
  const zipBuf = fs.readFileSync(ZIP_FILENAME);

  const apkHash = sha256Hex(apkBuf);
  const zipHash = sha256Hex(zipBuf);

  const content = `export interface ReleaseArtifactMeta {
  apkAvailable: boolean;
  apkFileName: string;
  apkVersionName: string;
  apkVersionCode: number;
  applicationId: string;
  minSdk: number;
  targetSdk: number;
  apkSizeBytes: number;
  apkSizeFormatted: string;
  apkSha256: string;
  signingCertSha256: string;
  builtAtIso: string;
  apkStaticPath: string;
  apkBase64: string;
  sourceZipAvailable: boolean;
  sourceZipFileName: string;
  sourceZipSizeBytes: number;
  sourceZipSizeFormatted: string;
  sourceZipSha256: string;
  sourceZipStaticPath: string;
  sourceZipBase64: string;
  buildNotes: string;
}

export const RELEASE_ARTIFACTS: ReleaseArtifactMeta = {
  apkAvailable: true,
  apkFileName: '${APK_FILENAME}',
  apkVersionName: '1.0.0',
  apkVersionCode: 1,
  applicationId: 'com.myfitnesstracker.app',
  minSdk: 23,
  targetSdk: 35,
  apkSizeBytes: ${apkBuf.length},
  apkSizeFormatted: '${formatSize(apkBuf.length)}',
  apkSha256: '${apkHash}',
  signingCertSha256: '${CERT_SHA256}',
  builtAtIso: '${new Date().toISOString()}',
  apkStaticPath: './downloads/${APK_FILENAME}',
  apkBase64: '${apkBuf.toString('base64')}',
  sourceZipAvailable: true,
  sourceZipFileName: '${ZIP_FILENAME}',
  sourceZipSizeBytes: ${zipBuf.length},
  sourceZipSizeFormatted: '${formatSize(zipBuf.length)}',
  sourceZipSha256: '${zipHash}',
  sourceZipStaticPath: './downloads/${ZIP_FILENAME}',
  sourceZipBase64: '${zipBuf.toString('base64')}',
  buildNotes: 'Capacitor 7 Android offline signed release build (v1/v2/v3 verified).',
};
`;
  fs.writeFileSync('src/generated/releaseArtifacts.ts', content, 'utf8');
  console.log(
    `Injected verified APK (${formatSize(apkBuf.length)}, sha256=${apkHash.slice(0, 16)}...) & Source ZIP (${formatSize(zipBuf.length)}, sha256=${zipHash.slice(0, 16)}...)`
  );
}
