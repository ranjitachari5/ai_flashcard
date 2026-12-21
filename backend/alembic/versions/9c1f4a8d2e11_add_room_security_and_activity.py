"""Add room security settings, answer locking, and participant activity events

Revision ID: 9c1f4a8d2e11
Revises: 7b4e91c2a8f0
Create Date: 2026-12-21 18:05:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '9c1f4a8d2e11'
down_revision: Union[str, None] = '7b4e91c2a8f0'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # QuizRoom additions
    op.add_column('quiz_rooms', sa.Column('is_locked', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('quiz_rooms', sa.Column('is_paused', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('quiz_rooms', sa.Column('paused_remaining_seconds', sa.Integer(), nullable=True))
    op.add_column('quiz_rooms', sa.Column('variant_pool_json', sa.Text(), nullable=True))

    # QuizRoomSettings table
    op.create_table(
        'quiz_room_settings',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('room_id', sa.Integer(), nullable=False),
        sa.Column('fullscreen_required', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('tab_monitoring_enabled', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('focus_monitoring_enabled', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('copy_restrictions_enabled', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('warning_threshold', sa.Integer(), nullable=False, server_default='3'),
        sa.Column('notify_host_on_warning', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('answer_reveal_mode', sa.String(length=30), nullable=False, server_default='end_of_quiz'),
        sa.Column('randomize_questions', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('randomize_options', sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column('enable_question_variants', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.ForeignKeyConstraint(['room_id'], ['quiz_rooms.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('room_id'),
    )
    op.create_index(op.f('ix_quiz_room_settings_id'), 'quiz_room_settings', ['id'], unique=False)

    # QuizParticipant additions
    op.add_column('quiz_participants', sa.Column('user_id', sa.Integer(), nullable=True))
    op.add_column('quiz_participants', sa.Column('assigned_questions_json', sa.Text(), nullable=True))
    op.add_column('quiz_participants', sa.Column('is_connected', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('quiz_participants', sa.Column('is_removed', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('quiz_participants', sa.Column('fullscreen_exit_count', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('quiz_participants', sa.Column('tab_switch_count', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('quiz_participants', sa.Column('focus_loss_count', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('quiz_participants', sa.Column('outside_time_ms', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('quiz_participants', sa.Column('disconnection_count', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('quiz_participants', sa.Column('reconnection_count', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('quiz_participants', sa.Column('warning_count', sa.Integer(), nullable=False, server_default='0'))
    op.add_column('quiz_participants', sa.Column('last_disconnected_at', sa.DateTime(timezone=True), nullable=True))
    op.create_foreign_key('fk_quiz_participants_user_id', 'quiz_participants', 'users', ['user_id'], ['id'], ondelete='SET NULL')

    # QuizAnswer additions
    op.add_column('quiz_answers', sa.Column('is_locked', sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column('quiz_answers', sa.Column('confirmed_at', sa.DateTime(timezone=True), nullable=True))

    # ParticipantActivityEvent table
    op.create_table(
        'participant_activity_events',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('room_id', sa.Integer(), nullable=False),
        sa.Column('participant_id', sa.Integer(), nullable=False),
        sa.Column('event_type', sa.String(length=50), nullable=False),
        sa.Column('event_timestamp', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('event_duration_ms', sa.Integer(), nullable=True),
        sa.Column('metadata_json', sa.Text(), nullable=True),
        sa.ForeignKeyConstraint(['participant_id'], ['quiz_participants.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['room_id'], ['quiz_rooms.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_participant_activity_events_id'), 'participant_activity_events', ['id'], unique=False)
    op.create_index(op.f('ix_participant_activity_events_participant_id'), 'participant_activity_events', ['participant_id'], unique=False)
    op.create_index(op.f('ix_participant_activity_events_room_id'), 'participant_activity_events', ['room_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_participant_activity_events_room_id'), table_name='participant_activity_events')
    op.drop_index(op.f('ix_participant_activity_events_participant_id'), table_name='participant_activity_events')
    op.drop_index(op.f('ix_participant_activity_events_id'), table_name='participant_activity_events')
    op.drop_table('participant_activity_events')

    op.drop_column('quiz_answers', 'confirmed_at')
    op.drop_column('quiz_answers', 'is_locked')

    op.drop_constraint('fk_quiz_participants_user_id', 'quiz_participants', type_='foreignkey')
    op.drop_column('quiz_participants', 'last_disconnected_at')
    op.drop_column('quiz_participants', 'warning_count')
    op.drop_column('quiz_participants', 'reconnection_count')
    op.drop_column('quiz_participants', 'disconnection_count')
    op.drop_column('quiz_participants', 'outside_time_ms')
    op.drop_column('quiz_participants', 'focus_loss_count')
    op.drop_column('quiz_participants', 'tab_switch_count')
    op.drop_column('quiz_participants', 'fullscreen_exit_count')
    op.drop_column('quiz_participants', 'is_removed')
    op.drop_column('quiz_participants', 'is_connected')
    op.drop_column('quiz_participants', 'assigned_questions_json')
    op.drop_column('quiz_participants', 'user_id')

    op.drop_index(op.f('ix_quiz_room_settings_id'), table_name='quiz_room_settings')
    op.drop_table('quiz_room_settings')

    op.drop_column('quiz_rooms', 'variant_pool_json')
    op.drop_column('quiz_rooms', 'paused_remaining_seconds')
    op.drop_column('quiz_rooms', 'is_paused')
    op.drop_column('quiz_rooms', 'is_locked')
