import logging
from typing import Optional

from pymongo import MongoClient, ASCENDING, DESCENDING
from pymongo.database import Database
from pymongo.errors import PyMongoError

from app.config import settings

logger = logging.getLogger("briefready.database")


class DatabaseManager:
    def __init__(self) -> None:
        self.client: Optional[MongoClient] = None
        self.db: Optional[Database] = None

    def connect(self) -> None:
        if self.client is not None and self.db is not None:
            return
        client = MongoClient(
            settings.MONGODB_URI,
            serverSelectionTimeoutMS=5000,
            connectTimeoutMS=5000,
            socketTimeoutMS=10000,
        )
        # Force connection verification
        client.admin.command("ping")
        self.client = client
        self.db = client[settings.MONGODB_DB_NAME]
        self._ensure_indexes()
        logger.info("Connected to MongoDB database '%s'", settings.MONGODB_DB_NAME)

    def _ensure_indexes(self) -> None:
        if self.db is None:
            return
        self.db.users.create_index([("email", ASCENDING)], unique=True)
        self.db.users.create_index([("userId", ASCENDING)], unique=True)

        self.db.projects.create_index([("projectId", ASCENDING)], unique=True)
        self.db.projects.create_index([("userId", ASCENDING), ("updatedAt", DESCENDING)])
        self.db.projects.create_index([("userId", ASCENDING), ("createdAt", DESCENDING)])

        self.db.questions.create_index([("questionId", ASCENDING)], unique=True)
        self.db.questions.create_index([("projectId", ASCENDING), ("createdAt", ASCENDING)])
        self.db.questions.create_index([("userId", ASCENDING), ("projectId", ASCENDING)])

        self.db.activities.create_index([("userId", ASCENDING), ("createdAt", DESCENDING)])
        self.db.activities.create_index([("projectId", ASCENDING), ("createdAt", DESCENDING)])

    def get_db(self) -> Database:
        if self.db is None:
            self.connect()
        assert self.db is not None
        return self.db

    def ping(self) -> bool:
        try:
            if self.client is None:
                self.connect()
            assert self.client is not None
            self.client.admin.command("ping")
            return True
        except PyMongoError:
            return False

    def close(self) -> None:
        if self.client is not None:
            self.client.close()
            self.client = None
            self.db = None


db_manager = DatabaseManager()
