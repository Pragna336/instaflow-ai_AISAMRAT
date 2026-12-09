import unittest
from datetime import datetime

from app.schemas import PostResponse


class PostResponseTests(unittest.TestCase):
    def test_naive_database_schedule_times_are_serialized_as_utc(self):
        timestamp = datetime(2026, 12, 9, 0, 30)
        post = PostResponse(
            id=1,
            account_id=1,
            caption="Scheduled caption",
            status="scheduled",
            media_type="image",
            scheduled_at=timestamp,
            created_at=timestamp,
            updated_at=timestamp,
        )

        serialized = post.model_dump(mode="json")

        self.assertTrue(serialized["scheduled_at"].endswith("Z"))
        self.assertTrue(serialized["created_at"].endswith("Z"))


if __name__ == "__main__":
    unittest.main()
