import subprocess as sp,pathlib,plistlib,sys
app=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'dist/iphonesimulator/Orchard Rush.app').resolve()
app_id=plistlib.loads((app/'Info.plist').read_bytes())['CFBundleIdentifier']
scratch=pathlib.Path('dist/checks').resolve()
devices=scratch/'simulators'
devices.mkdir(exist_ok=True,parents=True)
def sim(*args,t=35):
 return sp.check_output(['xcrun','simctl','--set',str(devices),*args],timeout=t,text=True).strip()
identifier=sim('create','Waystone-Stage-Lab','com.apple.CoreSimulator.SimDeviceType.iPhone-Duo','com.apple.CoreSimulator.SimRuntime.iOS-27-2-iPhone19-4')
(scratch/'sim.id').write_text(identifier)
try:
 print(sim('boot',identifier,t=75))
 print(sim('bootstatus',identifier,'-b',t=90)[-500:])
 print(sim('install',identifier,str(app)))
 import os
 os.environ['SIMCTL_CHILD_WAYSTONE_CHECK']='1'
 print(sim('launch',identifier,app_id))
 import time
 time.sleep(9)
 print(sim('io',identifier,'screenshot','--display=1',str(scratch/'ios.png')))
 container=pathlib.Path(sim('get_app_container',identifier,app_id,'data'))
 report=(container/'Documents/check.txt').read_text()
 assert report.strip()
 (scratch/'simulator.txt').write_text(report)
 print(report)
finally:
 try:sim('shutdown',identifier,t=25)
 except Exception:pass
 sim('delete',identifier)
