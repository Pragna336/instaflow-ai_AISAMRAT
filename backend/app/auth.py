from datetime import datetime, timedelta
from secrets import token_urlsafe

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

from .config import settings
from .database import get_db
from .models import AutomationRule, Conversation, InstagramAccount, Lead, Message, Post, PostComment, User

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer(auto_error=False)
DEMO_USER_EMAIL = "demo@instaflow.local"
DEMO_CUSTOMERS = [
    ("Maya Rao", "maya.creates", "Is this available in blue?", "Interested", "Asked about the blue option and delivery."),
    ("Daniel Kim", "daniel.k", "How can I place an order?", "New Lead", "Asked about the ordering process."),
    ("Ava Patel", "ava.patel", "The new collection looks lovely!", "Contacted", "Positive engagement on the launch."),
    ("Noah Williams", "noah.w", "Do you ship internationally?", "New Lead", "Needs shipping details."),
    ("Sofia Martinez", "sofia.makes", "I had an issue with my last order.", "Follow-up Pending", "Escalate order issue to support."),
    ("Ethan Chen", "ethan.chen", "What sizes are available?", "Interested", "Asked about size options."),
    ("Amara Okafor", "amara.studio", "Beautiful work, congratulations!", "Converted", "Returning customer; interested in the new launch."),
    ("Leo Fischer", "leo.fischer", "When will this be back in stock?", "Contacted", "Follow up when inventory is confirmed."),
    ("Priya Nair", "priya.n", "Could you share more details?", "New Lead", "Needs product information."),
    ("Oliver Brown", "oliver.b", "The caption is a little confusing.", "Follow-up Pending", "Clarify the campaign offer."),
    ("Isabella Costa", "bella.costa", "Love this idea—can't wait to see more.", "Converted", "Engaged with the campaign."),
    ("Jayden Brooks", "jay.brooks", "Is there a deadline for the offer?", "Interested", "Asked about promotion timing."),
]
DEMO_COMMENTS = [
    ("mira.creates", "Mira", "Love the creativity in this post! The colors look amazing.", "positive"),
    ("sam.lee", "Sam", "This is exactly the inspiration I needed today.", "positive"),
    ("nina.r", "Nina", "What time does the campaign go live?", "neutral"),
    ("alex.p", "Alex", "The text on the image is hard to read on mobile.", "negative"),
    ("jo.and.co", "Jo", "Great idea—can't wait to see more.", "positive"),
    ("kristenm", "Kristen", "The caption could explain the offer a bit better.", "negative"),
    ("robinmakes", "Robin", "Behind-the-scenes content is always fun to see.", "positive"),
    ("devon.k", "Devon", "Is this from the new launch?", "neutral"),
    ("theo_s", "Theo", "Thanks for sharing the update.", "neutral"),
    ("leecreates", "Lee", "I wish there were more details about the products.", "negative"),
    ("maya.rao", "Maya", "The launch looks exciting, congrats!", "positive"),
    ("juleswrites", "Jules", "Will there be another update tomorrow?", "neutral"),
    ("nora.g", "Nora", "The checkout link keeps failing for me.", "negative"),
    ("miles.design", "Miles", "Such a thoughtful launch. Well done!", "positive"),
    ("rhea.k", "Rhea", "Are these available in other colors?", "neutral"),
    ("kai.studio", "Kai", "I received the wrong item and haven't heard back.", "negative"),
    ("ella.rose", "Ella", "This made my day. Beautifully done!", "positive"),
    ("omar.creates", "Omar", "Could you explain how this works?", "neutral"),
]


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return pwd_context.verify(password, password_hash)


def ensure_default_workspace(db: Session, user: User) -> None:
    account = db.query(InstagramAccount).filter(InstagramAccount.user_id == user.id).first()
    if not account:
        account = InstagramAccount(user_id=user.id, username="demo_creator", status="demo")
        db.add(account)
        db.flush()
    if account.status != "demo":
        return

    posts = db.query(Post).filter(Post.account_id == account.id).order_by(Post.id).all()
    if not posts:
        posts = [
            Post(
                account_id=account.id,
                caption="A fresh campaign idea for your community ✨ #CreativeStudio",
                status="published",
                likes=1840,
                comments=96,
                reach=12400,
            ),
            Post(
                account_id=account.id,
                caption="Behind the scenes from today's launch.",
                status="scheduled",
                scheduled_at=datetime.utcnow(),
                likes=210,
                comments=18,
                reach=1750,
            ),
            Post(
                account_id=account.id,
                caption="Meet the people and ideas behind our newest collection.",
                status="published",
                published_at=datetime.utcnow(),
                likes=920,
                comments=54,
                reach=7300,
            ),
        ]
        db.add_all(posts)
        db.flush()

    existing_conversations = {
        conversation.customer_username: conversation
        for conversation in db.query(Conversation).filter(Conversation.account_id == account.id).all()
    }
    for index, (name, username, last_message, _, _) in enumerate(DEMO_CUSTOMERS):
        conversation = existing_conversations.get(username)
        if not conversation:
            conversation = Conversation(
                account_id=account.id,
                customer_name=name,
                customer_username=username,
                last_message=last_message,
                unread=index % 3 == 0,
            )
            db.add(conversation)
            db.flush()
        if not db.query(Message).filter(Message.conversation_id == conversation.id).first():
            db.add_all([
                Message(conversation_id=conversation.id, direction="incoming", content=last_message),
                Message(
                    conversation_id=conversation.id,
                    direction="outgoing",
                    content="Thanks for reaching out! Our team will help with that.",
                ),
            ])

    existing_leads = {
        lead.username
        for lead in db.query(Lead).filter(Lead.account_id == account.id).all()
    }
    for name, username, _, stage, notes in DEMO_CUSTOMERS:
        if username not in existing_leads:
            db.add(Lead(
                account_id=account.id,
                username=username,
                product_interest="Summer Collection" if stage in {"Interested", "Converted"} else "Product enquiry",
                stage=stage,
                notes=notes,
            ))

    if not db.query(AutomationRule).filter(AutomationRule.account_id == account.id).first():
        db.add(AutomationRule(
            account_id=account.id,
            name="Sentiment-based comment triage",
            trigger_keywords="sentiment workflow",
            response_template="Positive comments get a reply draft; negative feedback is routed for review; neutral comments get a draft.",
            active=True,
        ))

    existing_comments = {
        (comment.post_id, comment.author_username): comment
        for comment in db.query(PostComment)
        .join(Post, PostComment.post_id == Post.id)
        .filter(Post.account_id == account.id)
        .all()
    }
    for index, (username, name, text, sentiment) in enumerate(DEMO_COMMENTS):
        post = posts[index % len(posts)]
        existing_comment = existing_comments.get((post.id, username))
        initial_status = {
            "positive": "auto_reply_ready",
            "neutral": "draft_ready",
            "negative": "needs_review",
        }[sentiment] if index < 6 else "pending"
        initial_reply = (
            "Thank you for the kind words! We're glad this resonated with you."
            if sentiment == "positive"
            else "Thanks for your question. Our team will follow up with the details."
            if sentiment == "neutral"
            else None
        )
        if not existing_comment:
            db.add(PostComment(
                post_id=post.id,
                author_name=name,
                author_username=username,
                text=text,
                sentiment=sentiment,
                workflow_status=initial_status,
                response_draft=initial_reply if initial_status != "pending" else None,
            ))
        elif index < 6 and existing_comment.workflow_status == "pending":
            existing_comment.workflow_status = initial_status
            existing_comment.response_draft = initial_reply

    db.commit()


def get_demo_user(db: Session) -> User:
    user = db.query(User).filter(User.email == DEMO_USER_EMAIL).first()
    if not user:
        user = User(
            name="Demo User",
            email=DEMO_USER_EMAIL,
            password_hash=hash_password(token_urlsafe(32)),
        )
        db.add(user)
        db.flush()
    ensure_default_workspace(db, user)
    return user


def create_token(user_id: int) -> str:
    expire = datetime.utcnow() + timedelta(minutes=settings.access_token_expire_minutes)
    return jwt.encode({"sub": str(user_id), "exp": expire}, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        if settings.demo_access_enabled:
            return get_demo_user(db)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")

    try:
        payload = jwt.decode(credentials.credentials, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
        user_id = int(payload["sub"])
    except (JWTError, KeyError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired session")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user