// Maintenance check for a clean, signed DeepSeek Harness mac-arm64 distribution.
// node scripts/check-macos-sidecars.mjs '/path/to/DeepSeek Harness.app'
// Prints review data only. An unknown build exits nonzero and cannot enroll itself.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {signedSidecars} from '../lib/signed-sidecars.mjs';

assert.equal(process.platform, 'darwin', 'Run on macOS');
assert.equal(process.argv.length, 3, 'Pass the path to one clean DeepSeek Harness.app');
const app = fs.realpathSync(process.argv[2]);
const contents = path.join(app, 'Contents');
const archive = path.join(contents, 'Resources/app.asar');
const developer = 'anchor apple generic and certificate leaf[subject.OU] = "NAN929V4UM" and certificate leaf[field.1.2.840.113635.100.6.1.13] exists';
function verify(file, bundle = false) {
  assert.equal(fs.realpathSync(file), file, 'Unexpected symlink');
  const requirement = bundle ? `${developer} and identifier "com.deepseek.dsh"` : developer;
  execFileSync('/usr/bin/codesign', ['--verify', '--strict', ...(bundle ? ['--deep'] : []), '-R=' + requirement, file]);
}
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
verify(app, true);
const info = JSON.parse(execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', path.join(contents, 'Info.plist')], {encoding:'utf8'}));
assert.equal(fs.realpathSync(archive), archive);
const bytes = fs.readFileSync(archive);
assert.equal(bytes.readUInt32LE(0), 4);
const length = bytes.readUInt32LE(12);
assert.ok(length > 0 && length + 16 <= bytes.length && length + 8 <= bytes.readUInt32LE(4));
const header = bytes.subarray(16, 16 + length);
const key = sha256(header);
assert.deepEqual(info.ElectronAsarIntegrity['Resources/app.asar'], {algorithm:'SHA256', hash:key});
const native = JSON.parse(header).files.lib.files.native.files['darwin-arm64'].files;
const names = ['frame-forwarding.node', 'shared-texture-hop.node', 'shared-texture-ingress.node'];
assert.deepEqual(Object.keys(native).filter(name => name.endsWith('.node')).sort(), names, 'Review the changed module list');
const hashes = {};
for (const name of names) {
  assert.equal(native[name].unpacked, true, name);
  const rel = `lib/native/darwin-arm64/${name}`;
  const file = path.join(`${archive}.unpacked`, rel);
  verify(file);
  hashes[rel] = sha256(fs.readFileSync(file));
}
verify(app, true);
const pinned = signedSidecars.get(key);
console.log(JSON.stringify({version:info.CFBundleShortVersionString, archive:sha256(bytes), header:key, hashes}, null, 2));
assert.ok(pinned, 'Unrecognized build. Review the signed distribution and test a staged extraction before updating the table.');
assert.deepEqual(Object.fromEntries(pinned), hashes, 'Signed module hashes differ from the pinned release');
console.log('Verified developer identity, ASAR header and all three pinned macOS modules.');
