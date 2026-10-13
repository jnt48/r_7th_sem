
import os
import psycopg2


def main():
    database_url = os.environ.get("DATABASE_URL")

    if not database_url:
        print("DATABASE_URL is not set. PostgreSQL connection skipped.")
        return

    conn = None
    cur = None

    try:
        conn = psycopg2.connect(database_url)
        cur = conn.cursor()

        query_sql = """
            SELECT table_name
            FROM information_schema.tables
            WHERE table_schema = 'public'
            ORDER BY table_name;
        """

        cur.execute(query_sql)
        tables = cur.fetchall()

        if tables:
            print("Tables found:")
            for table in tables:
                print(table[0])
        else:
            print("No tables found.")

    except psycopg2.Error as e:
        print("Database connection or query failed:", e)

    finally:
        if cur is not None:
            cur.close()
        if conn is not None:
            conn.close()


if __name__ == "__main__":
    main()
