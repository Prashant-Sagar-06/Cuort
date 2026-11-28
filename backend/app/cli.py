import argparse
import getpass
import sys
from typing import Optional, Sequence

from pydantic import EmailStr, TypeAdapter, ValidationError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.database import SessionLocal
from backend.app.models.user import User, UserRole
from backend.app.security.passwords import hash_password


def provision_privileged_user(
    db: Session,
    email: str,
    full_name: str,
    password: str,
    role: UserRole,
) -> User:
    if role not in {UserRole.ADMIN, UserRole.SUPPORT_AGENT}:
        raise ValueError("Only admin and support-agent roles can be provisioned")
    if len(password) < 12:
        raise ValueError("Privileged account passwords must be at least 12 characters")

    normalized_email = str(TypeAdapter(EmailStr).validate_python(email.strip())).lower()
    normalized_name = full_name.strip()
    if not normalized_name:
        raise ValueError("Full name cannot be empty")
    if db.query(User).filter(User.email == normalized_email).first():
        raise ValueError("An account with this email already exists")

    user = User(
        email=normalized_email,
        full_name=normalized_name,
        hashed_password=hash_password(password),
        role=role,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ValueError("An account with this email already exists") from exc
    db.refresh(user)
    return user


def clear_all_data(db: Session, keep_admins: bool = True) -> dict:
    from backend.app.models.agent_run import AgentRun
    from backend.app.models.ticket import Ticket, TicketMessage, TicketAssignment
    from backend.app.models.knowledge import KnowledgeDocument, KnowledgeChunk
    
    runs = db.query(AgentRun).delete()
    msgs = db.query(TicketMessage).delete()
    assigns = db.query(TicketAssignment).delete()
    tickets = db.query(Ticket).delete()
    chunks = db.query(KnowledgeChunk).delete()
    docs = db.query(KnowledgeDocument).delete()
    
    if not keep_admins:
        db.query(User).delete()
    db.commit()
    return {
        "agent_runs": runs,
        "messages": msgs,
        "assignments": assigns,
        "tickets": tickets,
        "chunks": chunks,
        "documents": docs,
    }


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Manage Cuort accounts and database.")
    commands = parser.add_subparsers(dest="command", required=True)
    provision = commands.add_parser(
        "provision-user",
        help="Create a support-agent or admin account from a trusted environment",
    )
    provision.add_argument("--role", choices=("support_agent", "admin"), required=True)
    provision.add_argument("--email", required=True)
    provision.add_argument("--full-name", required=True)

    clear_cmd = commands.add_parser(
        "clear-data",
        help="Wipe all tickets, messages, telemetry, and knowledge documents",
    )
    clear_cmd.add_argument(
        "--wipe-users",
        action="store_true",
        default=False,
        help="Also remove non-admin users",
    )

    args = parser.parse_args(argv)

    if args.command == "clear-data":
        with SessionLocal() as db:
            result = clear_all_data(db=db, keep_admins=not args.wipe_users)
            print(f"Cleared {result['tickets']} tickets, {result['documents']} documents, {result['agent_runs']} agent runs.")
        return 0

    password = getpass.getpass("Password (12+ characters): ")
    confirmation = getpass.getpass("Confirm password: ")
    if password != confirmation:
        print("Passwords do not match.", file=sys.stderr)
        return 2

    try:
        with SessionLocal() as db:
            user = provision_privileged_user(
                db=db,
                email=args.email,
                full_name=args.full_name,
                password=password,
                role=UserRole(args.role),
            )
    except (ValueError, ValidationError) as exc:
        print(f"Account was not created: {exc}", file=sys.stderr)
        return 2

    print(f"Created {user.role.value} account for {user.email}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
