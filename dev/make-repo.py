# Writes homebrew.json, a webOS Homebrew Channel repository with Teledrome in it.
# Run after each build:  python3 dev/make-repo.py <path to the built .ipk>
# The manifest is inline (as in the official repo's apps.json), so the TV needs no other file.
import hashlib, json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GH = 'https://github.com/TheoGal/teledrome'
RAW = 'https://raw.githubusercontent.com/TheoGal/teledrome/main'

info = json.load(open(os.path.join(ROOT, 'app', 'appinfo.json')))
ipk = sys.argv[1]
name = os.path.basename(ipk)
manifest = {
    'id': info['id'],
    'version': info['version'],
    'type': 'web',
    'title': info['title'],
    'appDescription': 'Navidrome client for LG webOS TVs',
    'iconUri': RAW + '/docs/icon.png',
    'sourceUrl': GH,
    'rootRequired': False,
    'ipkUrl': '%s/releases/download/v%s/%s' % (GH, info['version'], name),
    'ipkHash': {'sha256': hashlib.sha256(open(ipk, 'rb').read()).hexdigest()},
    'ipkSize': os.path.getsize(ipk),
}
repo = {'packages': [{
    'id': info['id'],
    'title': info['title'],
    'iconUri': manifest['iconUri'],
    'manifest': manifest,
    'fullDescriptionUrl': RAW + '/docs/homebrew.html',  # shown on the app's page in the channel (HTML, images allowed)
    'shortDescription': 'Navidrome client for LG webOS TVs, made for the D-pad and the Magic Remote. Needs Navidrome 0.65.0 or newer.',
}]}
with open(os.path.join(ROOT, 'homebrew.json'), 'w') as f:
    json.dump(repo, f, indent=2)
    f.write('\n')
print('homebrew.json:', manifest['version'], manifest['ipkHash']['sha256'][:12])
