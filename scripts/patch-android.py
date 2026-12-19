"""Roda no GitHub Actions depois de `npx cap add android`.
Aplica: icones/splash, versao, e assinatura de release (se houver keystore)."""
import os, re, shutil, sys, json

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
app = os.path.join(root, 'android', 'app')
gradle = os.path.join(app, 'build.gradle')

# 1) icones, splash e cor de fundo do icone
src = os.path.join(root, 'android-res')
dst = os.path.join(app, 'src', 'main', 'res')
for base, _, files in os.walk(src):
    for f in files:
        rel = os.path.relpath(os.path.join(base, f), src)
        out = os.path.join(dst, rel)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        shutil.copyfile(os.path.join(base, f), out)

# 2) gradle: versao + assinatura
g = open(gradle, encoding='utf-8').read()
pkg = json.load(open(os.path.join(root, 'package.json')))
code = os.environ.get('VERSION_CODE', '1')
g, n1 = re.subn(r'versionCode\s*=?\s*\d+', 'versionCode ' + code, g, count=1)
g, n2 = re.subn(r'versionName\s*=?\s*"[^"]*"', 'versionName "%s"' % pkg['version'], g, count=1)
signing = '''
    signingConfigs {
        release {
            if (System.getenv("KEYSTORE_PATH")) {
                storeFile file(System.getenv("KEYSTORE_PATH"))
                storePassword System.getenv("KEYSTORE_PASSWORD")
                keyAlias System.getenv("KEY_ALIAS")
                keyPassword System.getenv("KEYSTORE_PASSWORD")
            }
        }
    }
'''
g, n4 = re.subn(r'(buildTypes\s*\{\s*release\s*\{\n)',
                lambda m: m.group(1) + '            if (System.getenv("KEYSTORE_PATH")) { signingConfig signingConfigs.release }\n', g, count=1)
g, n3 = re.subn(r'(\nandroid\s*\{\n)', lambda m: m.group(1) + signing, g, count=1)
if not (n1 and n2 and n3 and n4):
    sys.exit('ERRO: nao consegui ajustar build.gradle (%s %s %s %s)' % (n1, n2, n3, n4))
open(gradle, 'w', encoding='utf-8').write(g)
print('android ajustado: versionCode', code, 'versionName', pkg['version'])

# 3) permissoes de notificacao (lembretes da rotina)
mf = os.path.join(app, 'src', 'main', 'AndroidManifest.xml')
m = open(mf, encoding='utf-8').read()
for perm in ('android.permission.POST_NOTIFICATIONS', 'android.permission.RECEIVE_BOOT_COMPLETED', 'android.permission.SCHEDULE_EXACT_ALARM'):
    if perm not in m:
        m = m.replace('<application', '<uses-permission android:name="%s" />\n    <application' % perm, 1)
open(mf, 'w', encoding='utf-8').write(m)
print('permissoes de notificacao ok')
