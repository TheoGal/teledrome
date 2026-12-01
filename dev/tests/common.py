import os
# the app is opened straight from disk; the mock server (dev/mock.js) must be running on port 4533
APP_URL = 'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'app', 'index.html'))
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
os.makedirs('/tmp/teledrome-shots', exist_ok=True)
