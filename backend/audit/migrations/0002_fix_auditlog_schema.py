"""
Fix audit_auditlog table schema.

The 0001_initial migration was applied with --fake against a Railway DB that
already had an older audit_auditlog table with different columns:
  OLD:  id, action, object_type, object_id, metadata, created_at, actor_id
  NEW:  id, object_type, object_id, object_repr, action, field_name,
        old_value, new_value, extra_data, user_repr, ip_address,
        user_agent, timestamp, user_id

The table has 0 rows so we safely drop-and-recreate with the correct schema.
"""
from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('audit', '0001_initial'),
    ]

    operations = [
        migrations.RunSQL(
            sql="""
                DROP TABLE IF EXISTS audit_auditlog CASCADE;

                CREATE TABLE audit_auditlog (
                    id            bigserial PRIMARY KEY,
                    object_type   varchar(50)  NOT NULL,
                    object_id     integer      NOT NULL,
                    object_repr   varchar(255) NOT NULL DEFAULT '',
                    action        varchar(30)  NOT NULL,
                    field_name    varchar(100) NOT NULL DEFAULT '',
                    old_value     text         NULL,
                    new_value     text         NULL,
                    extra_data    jsonb        NOT NULL DEFAULT '{}',
                    user_repr     varchar(200) NOT NULL DEFAULT '',
                    ip_address    inet         NULL,
                    user_agent    text         NOT NULL DEFAULT '',
                    "timestamp"   timestamptz  NOT NULL DEFAULT now(),
                    user_id       bigint       NULL
                        REFERENCES users_user(id)
                        ON DELETE SET NULL
                        DEFERRABLE INITIALLY DEFERRED
                );

                CREATE INDEX audit_auditlog_object_type_d2c5ce_idx
                    ON audit_auditlog (object_type);
                CREATE INDEX audit_audit_object__1f9df3_idx
                    ON audit_auditlog (object_type, object_id);
                CREATE INDEX audit_auditlog_action_8f6ebf_idx
                    ON audit_auditlog (action);
                CREATE INDEX audit_audit_user_id_e8be02_idx
                    ON audit_auditlog (user_id, "timestamp");
                CREATE INDEX audit_auditlog_timestamp_idx
                    ON audit_auditlog ("timestamp");
            """,
            reverse_sql="DROP TABLE IF EXISTS audit_auditlog CASCADE;",
        ),
    ]
