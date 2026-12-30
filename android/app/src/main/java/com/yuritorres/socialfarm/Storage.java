package com.yuritorres.socialfarm;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;

/** Banco e imagens no armazenamento interno, com os mesmos nomes da pasta data/ do computador. */
final class Storage {
    static final String DATABASE = "ugc.db";
    private static final String MEDIA = "media/";
    private static final Pattern MEDIA_NAME = Pattern.compile("[\\w-]+\\.(jpg|png|webp)");
    private static final Pattern VIDEO_NAME = Pattern.compile("video-[\\w-]+\\.(mp4|mov|webm)");
    /** Uma cópia adulterada pode se expandir sem fim ao ser aberta. */
    private static final long MAX_BACKUP_BYTES = 2_000_000_000L;

    /** Lança IOException se o banco da cópia não servir. */
    interface DatabaseCheck {
        void check(File database) throws IOException;
    }

    private final File root;
    /** Fora de data/ para não entrar na cópia de segurança nem sumir ao restaurar uma. */
    private final File videos;
    private final DatabaseCheck databaseCheck;

    Storage(File filesDir, DatabaseCheck databaseCheck) {
        this.databaseCheck = databaseCheck;
        root = new File(filesDir, "data");
        videos = new File(filesDir, "videos");
        //noinspection ResultOfMethodCallIgnored
        videos.mkdirs();
        //noinspection ResultOfMethodCallIgnored
        mediaDir().mkdirs();
    }

    File mediaDir() {
        return new File(root, MEDIA);
    }

    synchronized byte[] readDatabase() throws IOException {
        File file = new File(root, DATABASE);
        return file.exists() ? Files.readAllBytes(file.toPath()) : null;
    }

    synchronized void writeDatabase(byte[] bytes) throws IOException {
        writeAtomically(new File(root, DATABASE), bytes);
    }

    synchronized void writeMedia(String name, byte[] bytes) throws IOException {
        if (!MEDIA_NAME.matcher(name).matches()) throw new IOException("Nome de imagem inválido");
        writeAtomically(new File(mediaDir(), name), bytes);
    }

    synchronized void removeMedia(String name) {
        //noinspection ResultOfMethodCallIgnored
        if (MEDIA_NAME.matcher(name).matches()) new File(mediaDir(), name).delete();
    }

    /** Um vídeo demora para copiar; sem synchronized, o resto do aplicativo continua gravando. */
    String saveVideo(InputStream input, String extension) throws IOException {
        String name = "video-" + UUID.randomUUID() + "." + extension;
        if (!VIDEO_NAME.matcher(name).matches()) throw new IOException("Formato de vídeo inválido");
        File temporary = new File(videos, name + ".tmp");
        try {
            Files.copy(input, temporary.toPath());
            Files.move(temporary.toPath(), new File(videos, name).toPath());
        } finally {
            Files.deleteIfExists(temporary.toPath());
        }
        return name;
    }

    File video(String name) throws IOException {
        File file = new File(videos, name);
        if (!VIDEO_NAME.matcher(name).matches() || !file.exists()) throw new IOException("Vídeo não encontrado");
        return file;
    }

    void keepVideos(Set<String> names) {
        File[] unused = videos.listFiles((dir, name) -> !names.contains(name));
        //noinspection ResultOfMethodCallIgnored
        if (unused != null) for (File file : unused) file.delete();
    }

    synchronized void exportTo(OutputStream output) throws IOException {
        try (ZipOutputStream zip = new ZipOutputStream(output)) {
            addToZip(zip, DATABASE, new File(root, DATABASE));
            File[] images = mediaDir().listFiles((dir, name) -> MEDIA_NAME.matcher(name).matches());
            if (images != null) for (File image : images) addToZip(zip, MEDIA + image.getName(), image);
        }
    }

    /** Só troca os dados atuais depois de abrir e conferir a cópia inteira. */
    synchronized void restoreFrom(InputStream input) throws IOException {
        File incoming = new File(root.getParentFile(), "data-nova");
        File previous = new File(root.getParentFile(), "data-anterior");
        deleteTree(incoming);
        try {
            unzip(input, incoming);
            File database = new File(incoming, DATABASE);
            if (!database.exists()) throw new IOException("A cópia não tem o banco");
            databaseCheck.check(database);
            deleteTree(previous);
            if (!root.renameTo(previous)) throw new IOException("Não consegui guardar os dados atuais");
            if (!incoming.renameTo(root)) {
                //noinspection ResultOfMethodCallIgnored
                previous.renameTo(root);
                throw new IOException("Não consegui trocar os dados");
            }
            deleteTree(previous);
        } finally {
            deleteTree(incoming);
        }
    }

    private static void unzip(InputStream input, File target) throws IOException {
        File media = new File(target, MEDIA);
        if (!media.mkdirs()) throw new IOException("Não consegui abrir a cópia");
        long total = 0;
        byte[] buffer = new byte[64 * 1024];
        try (ZipInputStream zip = new ZipInputStream(input)) {
            for (ZipEntry entry = zip.getNextEntry(); entry != null; entry = zip.getNextEntry()) {
                String name = entry.getName();
                boolean image = name.startsWith(MEDIA) && MEDIA_NAME.matcher(name.substring(MEDIA.length())).matches();
                // Só nomes conhecidos: um caminho como ../ escreveria fora da pasta.
                if (!image && !name.equals(DATABASE)) continue;
                try (FileOutputStream file = new FileOutputStream(new File(target, name))) {
                    for (int read = zip.read(buffer); read != -1; read = zip.read(buffer)) {
                        total += read;
                        if (total > MAX_BACKUP_BYTES) throw new IOException("Cópia grande demais");
                        file.write(buffer, 0, read);
                    }
                }
            }
        }
    }

    /** Se o celular desligar no meio da gravação, o arquivo anterior continua inteiro. */
    private static void writeAtomically(File file, byte[] bytes) throws IOException {
        File temporary = new File(file.getPath() + ".tmp");
        try (FileOutputStream output = new FileOutputStream(temporary)) {
            output.write(bytes);
            output.getFD().sync();
        }
        Files.move(temporary.toPath(), file.toPath(), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    private static void addToZip(ZipOutputStream zip, String name, File file) throws IOException {
        if (!file.exists()) return;
        zip.putNextEntry(new ZipEntry(name));
        byte[] buffer = new byte[64 * 1024];
        try (FileInputStream input = new FileInputStream(file)) {
            for (int read = input.read(buffer); read != -1; read = input.read(buffer)) zip.write(buffer, 0, read);
        }
        zip.closeEntry();
    }

    private static void deleteTree(File file) {
        File[] children = file.listFiles();
        if (children != null) for (File child : children) deleteTree(child);
        //noinspection ResultOfMethodCallIgnored
        file.delete();
    }
}
