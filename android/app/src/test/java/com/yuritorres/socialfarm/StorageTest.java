package com.yuritorres.socialfarm;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.Collections;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class StorageTest {
    @Rule public final TemporaryFolder folder = new TemporaryFolder();
    private static final byte[] PHOTO = {1, 2, 3};
    private static final byte[] DATABASE = {9, 3};
    private static final byte[] NEWER = {9, 4};
    private File files;
    private Storage storage;

    @Before
    public void setUp() throws IOException {
        files = folder.newFolder();
        storage = new Storage(files, StorageTest::check);
    }

    private static void check(File database) throws IOException {
        if (!Arrays.equals(DATABASE, Files.readAllBytes(database.toPath()))) throw new IOException("Banco inválido");
    }

    private static ByteArrayInputStream zip(String name, byte[] content) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(bytes)) {
            zip.putNextEntry(new ZipEntry(name));
            zip.write(content);
            zip.putNextEntry(new ZipEntry("../fora.jpg"));
            zip.write(PHOTO);
        }
        return new ByteArrayInputStream(bytes.toByteArray());
    }

    @Test
    public void copiaVoltaComBancoEFotos() throws IOException {
        byte[] original = DATABASE;
        storage.writeDatabase(original);
        storage.writeMedia("foto-1.jpg", PHOTO);
        ByteArrayOutputStream copy = new ByteArrayOutputStream();
        storage.exportTo(copy);

        Storage other = new Storage(folder.newFolder(), StorageTest::check);
        other.restoreFrom(new ByteArrayInputStream(copy.toByteArray()));
        assertArrayEquals(original, other.readDatabase());
        assertArrayEquals(PHOTO, Files.readAllBytes(new File(other.mediaDir(), "foto-1.jpg").toPath()));
    }

    @Test
    public void copiaInvalidaNaoMexeNosDados() throws IOException {
        byte[] original = DATABASE;
        storage.writeDatabase(original);
        assertThrows(IOException.class, () -> storage.restoreFrom(zip("ugc.db", PHOTO)));
        assertThrows(IOException.class, () -> storage.restoreFrom(zip("outro.txt", PHOTO)));
        assertThrows(IOException.class, () -> storage.restoreFrom(zip("ugc.db", NEWER)));
        assertArrayEquals(original, storage.readDatabase());
    }

    @Test
    public void ignoraCaminhosForaDaPasta() throws IOException {
        storage.restoreFrom(zip("ugc.db", DATABASE));
        assertFalse(new File(files, "fora.jpg").exists());
        assertThrows(IOException.class, () -> storage.writeMedia("../fora.jpg", PHOTO));
        assertTrue(storage.mediaDir().isDirectory());
    }

    @Test
    public void videoSobreviveARestauracaoESaiQuandoNaoServeMais() throws IOException {
        storage.writeDatabase(DATABASE);
        String kept = storage.saveVideo(new ByteArrayInputStream(PHOTO), "mp4");
        String unused = storage.saveVideo(new ByteArrayInputStream(PHOTO), "mov");
        storage.restoreFrom(zip("ugc.db", DATABASE));
        storage.keepVideos(Collections.singleton(kept));
        assertArrayEquals(PHOTO, Files.readAllBytes(storage.video(kept).toPath()));
        assertThrows(IOException.class, () -> storage.video(unused));
        assertThrows(IOException.class, () -> storage.video("../data/ugc.db"));
    }
}
