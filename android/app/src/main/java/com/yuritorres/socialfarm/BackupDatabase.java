package com.yuritorres.socialfarm;

import android.database.SQLException;
import android.database.sqlite.SQLiteDatabase;
import java.io.File;
import java.io.IOException;

final class BackupDatabase {
    /** Quantas migrações src/server/schema.ts tem. Uma cópia mais nova que o aplicativo não abriria direito. */
    private static final int SCHEMA_VERSION = 4;

    private BackupDatabase() { }

    static void check(File database) throws IOException {
        // Sem um tratador próprio, o Android apagaria o arquivo ao achar que está corrompido.
        try (SQLiteDatabase db = SQLiteDatabase.openDatabase(
                database.getPath(), null, SQLiteDatabase.OPEN_READWRITE, corrupted -> { })) {
            if (db.getVersion() > SCHEMA_VERSION) throw new IOException("A cópia é de uma versão mais nova");
            db.compileStatement("SELECT COUNT(*) FROM personas").simpleQueryForLong();
            db.compileStatement("SELECT COUNT(*) FROM accounts").simpleQueryForLong();
        } catch (SQLException error) {
            throw new IOException("O banco da cópia não abre", error);
        }
    }
}
