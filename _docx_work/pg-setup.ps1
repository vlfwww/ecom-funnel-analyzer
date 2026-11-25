$hba = "C:\Program Files\PostgreSQL\17\data\pg_hba.conf"
Copy-Item $hba "$hba.bak_efa" -Force
$c = Get-Content $hba -Raw
# Temporarily allow local trust for setup
$c2 = $c -replace "scram-sha-256","trust"
Set-Content -Path $hba -Value $c2 -Encoding ASCII
Restart-Service postgresql-x64-17
Start-Sleep 3
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -h 127.0.0.1 -c "ALTER USER postgres WITH PASSWORD 'postgres';"
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -h 127.0.0.1 -c "SELECT 1 FROM pg_database WHERE datname='efa';" -t
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -h 127.0.0.1 -c "CREATE DATABASE efa OWNER postgres;" 2>&1
# restore auth
Copy-Item "$hba.bak_efa" $hba -Force
Restart-Service postgresql-x64-17
Start-Sleep 3
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -h 127.0.0.1 -c "SELECT current_user, current_database();" 2>&1 | Out-File "D:\ucheba\4 курс\КП\ecom-funnel-analyzer\_docx_work\pg-setup.txt"
