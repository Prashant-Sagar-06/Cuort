# Running Cuort with Docker Desktop

## Start the complete application

1. Start Docker Desktop.
2. From the project root in PowerShell, run:

   ```powershell
   .\start.ps1
   ```

On the first run, the script generates a private `.env` containing unique database and JWT secrets, builds the containers, and waits for the services to become healthy. Open `http://localhost:5173`.

The API is available at `http://localhost:8000`, with interactive documentation at `http://localhost:8000/docs`. PostgreSQL and Redis are available only inside the Compose network, except PostgreSQL's local development port `5432`.

If you manually set `POSTGRES_PASSWORD`, use URL-safe characters because Compose embeds it in the API database URL.

To enable AI-generated ticket analysis and draft replies, add a valid `GROQ_API_KEY` to `.env` and restart:

```powershell
docker compose up --build --detach --wait
```

Ticket creation, conversations, and human replies work without the optional model provider.

## Accounts and roles

Public registration creates customer accounts. Create the first administrator from the project root after startup; the command securely prompts for a password:

```powershell
docker compose exec api python -m backend.app.cli provision-user --role admin --email admin@example.com --full-name "Cuort Admin"
```

Create support staff with `--role support_agent`. Privileged roles are intentionally not available through public signup.

## Useful commands

```powershell
docker compose ps
docker compose logs -f api
docker compose exec api python -m pytest backend/tests -q
Set-Location frontend; npm ci; npm run test:run
```

Stop the containers without deleting application data:

```powershell
docker compose down
```

Keep `.env` private and untracked. `docker compose down -v` deletes the database and Redis volumes; do not use it unless you intend to erase stored data.
