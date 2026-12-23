// 앱이 새 버전을 확인할 때 읽는 latest.json을 만든다.
// 사용법: node manifest.mjs <설치 파일 폴더> <버전> <내려받을 주소의 앞부분>
import { createHash, createPublicKey, verify } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const FILES = {
  "darwin-aarch64": "wf-newbie-alert-mac-arm64.app.tar.gz",
  "windows-x86_64": "wf-newbie-alert-windows-x64-setup.exe",
};
const [dir, version, base] = process.argv.slice(2);
const only = process.env.ONLY; // 시험할 때 한 운영체제만 넣는다

// 앱에 들어 있는 공개 키로 서명을 미리 확인한다. 비밀 키를 잘못 등록하면 모든 앱이 업데이트를 거절하기 때문이다.
const lines = (b64) => Buffer.from(b64, "base64").toString("utf8").split(/\r?\n/);
const conf = JSON.parse(readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
const pub = Buffer.from(lines(conf.plugins.updater.pubkey)[1], "base64"); // 종류 2 + 키 번호 8 + 공개 키 32바이트
const key = createPublicKey({ format: "jwk", key: { kty: "OKP", crv: "Ed25519", x: pub.subarray(10).toString("base64url") } });
function checkSignature(name, signature) {
  const text = lines(signature);
  const sig = Buffer.from(text[1], "base64"); // 종류 2 + 키 번호 8 + 서명 64바이트
  const hash = createHash("blake2b512").update(readFileSync(join(dir, name))).digest();
  if (sig.subarray(0, 2).toString() !== "ED" || !verify(null, hash, key, sig.subarray(10))) throw new Error(`${name}: signature does not match the app's public key`);
  if (!text[2].split("\t").includes(`version:${version}`)) throw new Error(`${name}: not signed as version ${version}`);
}

const platforms = {};
for (const [os, name] of Object.entries(FILES)) {
  if (only && only !== os) continue;
  const signature = readFileSync(join(dir, `${name}.sig`), "utf8").trim();
  if (!signature) throw new Error(`${name}.sig is empty`);
  checkSignature(name, signature);
  platforms[os] = { signature, url: `${base}/${name}` };
}
writeFileSync(join(dir, "latest.json"), JSON.stringify({ version, pub_date: new Date().toISOString(), platforms }, null, 2));
