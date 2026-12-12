$status=Invoke-RestMethod http://127.0.0.1:8080/actuator/health -TimeoutSec 5
if ($status.status -ne 'UP') {throw 'SpendBuddy backend unavailable'}
$status.status