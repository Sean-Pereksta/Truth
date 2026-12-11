"""Regression checks for existing game directories on the Auth/Firestore emulators.

Start both local emulators, then invoke python tests/shared_rules.py --project
<emulator-project-id>. Uses a new anonymous test user and a random four-digit
code. Only 127.0.0.1 endpoints are used.
"""
import argparse
from datetime import datetime, timedelta, timezone
import json
from random import SystemRandom
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import uuid4


def request(method, url, token=None, body=None):
    headers = {'Content-Type':'application/json'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    data = json.dumps(body).encode() if body is not None else None
    try:
        response = urlopen(Request(url, data, headers, method=method), timeout=10)
    except HTTPError as exc:
        response = exc
    with response:
        return response.status, response.read()


def field(v):
    if isinstance(v, bool):
        return {'booleanValue':v}
    if isinstance(v, int):
        return {'integerValue':str(v)}
    if isinstance(v, datetime):
        return {'timestampValue':v.isoformat().replace('+00:00','Z')}
    return {'stringValue':v}


def main(project):
    base = f'http://127.0.0.1:8080/v1/projects/{project}/databases/(default)/documents'
    database = f'projects/{project}/databases/(default)/documents/'

    def signup():
        code, raw = request('POST','http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=local',
                            body={'returnSecureToken':True})
        assert code == 200, raw
        return json.loads(raw)

    owner, visitor = signup(), signup()
    token, other = owner['idToken'], visitor['idToken']
    for collection in ('pgUsers','pgGroups','pgSecrets','pgRateLimits','pgEventReceipts','pgShots'):
        for path in (collection+'/sample',collection+'/sample/detail/inner'):
            for actor in (None,token):
                assert request('GET',base+'/'+path,actor)[0] == 403, path
                assert request('PATCH',base+'/'+path,actor,{'fields':{'value':field('test')}})[0] == 403, path

    def listing(path, values, actor=token):
        write = {'update':{'name':database+path,'fields':{k:field(v) for k,v in values.items()}},
                 'updateTransforms':[{'fieldPath':'updatedAt','setToServerValue':'REQUEST_TIME'}]}
        return request('POST',base+':commit',actor, {'writes':[write]})

    def public_query(parent, collection, limit=25):
        args = {'from':[{'collectionId':collection}],
                'where':{'fieldFilter':{'field':{'fieldPath':'visibility'},'op':'EQUAL','value':field('public')}},
                'limit':limit}
        return request('POST',base+parent+':runQuery',body={'structuredQuery':args})

    code = str(SystemRandom().randint(1000,9999))
    names = ('acorn','bannerlands','trashtactics','cat','lastsignal','mobamania','orbitbloom','historyrush')
    for name in names:
        is_acorn = name == 'acorn'
        directory = '' if is_acorn else f'/managedGameDirectories/{name}'
        collection = 'acornRallyLobbies' if is_acorn else 'lobbies'
        path = (directory + '/' + collection + '/' + code).strip('/')
        origin = 'https://integration-test.trycloudflare.com'
        cap = {'mobamania':6,'orbitbloom':4,'historyrush':3}.get(name,4)
        data = {'ownerUid':owner['localId'],'name':'Emulator room','visibility':'public','origin':origin,
                'joinUrl':origin+('/?room=join' if is_acorn else '/__catnmice/join'),
                'phase':'waiting','players':1,'capacity':cap,'queued':0,
                'expiresAt':datetime.now(timezone.utc)+timedelta(seconds=75)}
        if not is_acorn:
            data.update({'hostId':str(uuid4()), 'joinable':True})
        status, raw = listing(path,data)
        assert status == 200,(name,status,raw)
        assert request('GET',base+'/'+path)[0] == 200, name
        status, raw = public_query(directory,collection)
        assert status == 200 and any(row.get('document',{}).get('name') == database+path for row in json.loads(raw)), (name,status,raw)
        assert public_query(directory,collection,26)[0] == 403, name
        assert listing(path,{**data,'ownerUid':visitor['localId']},other)[0] == 403, name
        assert listing(path,{**data,'visibility':'code'})[0] == 200, name
        assert all(row.get('document',{}).get('name') != database+path
                   for row in json.loads(public_query(directory,collection)[1])), name
        if name != 'acorn':
            assert listing(path,{**data,'players':cap,'joinable':False})[0] == 200, name
            expected = 200 if name=='historyrush' else 403
            assert listing(path,{**data,'players':cap,'joinable':True})[0] == expected,name
        if name in ('mobamania','orbitbloom','historyrush'):
            invalid = {**data,'capacity':cap+10}
            assert listing(path,invalid)[0] == 403, name
        assert request('DELETE',base+'/'+path,other)[0] == 403, name
        assert request('DELETE',base+'/'+path,token)[0] == 200, name
    print('PASS: six restricted Personal Guard collections; Acorn Rally and seven existing server directories retain valid creates, public queries, private code visibility, owner updates/deletes, joinability, capacity constraints.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--project', default='magic-servers-1ca0c')
    main(parser.parse_args().project)
