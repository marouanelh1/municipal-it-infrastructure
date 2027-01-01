#!/usr/bin/env bash
# No network or root privileges. Exercise the parsing, discovery and SMB command paths.
set -euo pipefail
export PATH=/usr/bin:$PATH
plan=${1:-build/lab.env}
hostname(){ printf 'linux01\n'; }
ip(){ printf ' 192.168.56.20/24 \n'; }
getent(){
  case "$2" in
    DC01.oujda.test) echo '192.168.56.10 STREAM DC01' ;;
    linux01.oujda.test) echo '192.168.56.20 STREAM LINUX01' ;;
    *) return 1 ;;
  esac
}
realm(){ [[ "$*" == "discover oujda.test" ]]; }
id(){ [[ "$1" == 'ojd-it001@oujda.test' ]]; }
smbclient(){ [[ "$1" == '//DC01.oujda.test/OJD-IT' && "$3" == 'ojd-it001@oujda.test' ]]; }
( source linux/client.sh check "$plan" )
( source linux/client.sh verify "$plan" ojd-it001 IT )
if ( source linux/client.sh join "$plan" wrong.test dummy ); then exit 1; fi
echo 'PASS: Linux lab plan parsing, discovery and SMB arguments (mocked).'
