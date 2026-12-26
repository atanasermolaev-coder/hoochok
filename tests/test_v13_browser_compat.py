from kruchok import __version__
import json
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from kruchok.api import create_app

ROOT=Path(__file__).resolve().parents[1]
UUID='b3cf495e-2c2d-44dd-8615-4380bd301def'

@pytest.mark.parametrize('scheme',['safari-web-extension','moz-extension'])
def test_uuid_webextension_origin(scheme):
    origin=f'{scheme}://{UUID}'
    with TestClient(create_app()) as c:
        r=c.options('/api/v1/check',headers={'Origin':origin});assert r.status_code==200 and r.headers['access-control-allow-origin']==origin
        r=c.post('/api/v1/text',headers={'Origin':origin},json={'text':'Только сегодня'});assert r.status_code==200

@pytest.mark.parametrize('origin',['null','https://'+UUID,'safari-web-extension://fake-host','moz-extension://fake-host','safari-web-extension://'+UUID+'/evil'])
def test_no_blanket_permission(origin):
    with TestClient(create_app()) as c:assert c.post('/api/v1/text',headers={'Origin':origin},json={'text':'Только сегодня'}).status_code==403

def test_same_whitelist_for_safari_and_firefox(monkeypatch):
    monkeypatch.setenv('KRUCHOK_EXTENSION_IDS',UUID)
    with TestClient(create_app()) as c:
        assert c.options('/api/v1/check',headers={'Origin':'safari-web-extension://'+UUID.upper()}).status_code==200
        assert c.options('/api/v1/check',headers={'Origin':'moz-extension://12345678-1234-1234-1234-123456789abc'}).status_code==403

@pytest.mark.parametrize('folder,key',[('dist','service_worker'),('dist-safari','scripts'),('dist-firefox','scripts')])
def test_target_manifest(folder,key):
    base=ROOT/'extension'/folder
    manifest=json.loads((base/'manifest.json').read_text(encoding='utf-8'))
    assert manifest['manifest_version']==3 and manifest['version']==__version__ and key in manifest['background']
    if key=='scripts':
        assert manifest['background']['persistent'] is False
        assert all(':8000' not in host for host in manifest['host_permissions'])
    for filename in ['background.js','content.js','popup.js','popup.html','popup.css']:
        assert (base/filename).stat().st_size>0
