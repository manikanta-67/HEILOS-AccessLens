/*
 * accesslens-integrity: local file size and FNV-1a fingerprint utility.
 * FNV-1a is a non-cryptographic change-detection checksum. It is NOT a
 * tamper-proof signature, secure hash or substitute for authenticated storage.
 */
#include <errno.h>
#include <inttypes.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

#define FNV_OFFSET UINT64_C(14695981039346656037)
#define FNV_PRIME  UINT64_C(1099511628211)

int main(int argc, char **argv) {
    if (argc != 2) {
        fprintf(stderr, "usage: accesslens-integrity <local-file>\n");
        return 2;
    }
    FILE *file = fopen(argv[1], "rb");
    if (!file) {
        fprintf(stderr, "cannot open '%s': %d\n", argv[1], errno);
        return 2;
    }
    uint64_t hash = FNV_OFFSET;
    uint64_t bytes = 0;
    unsigned char buffer[8192];
    size_t count;
    while ((count = fread(buffer, 1, sizeof buffer, file)) > 0) {
        for (size_t i = 0; i < count; ++i) {
            hash ^= buffer[i];
            hash *= FNV_PRIME;
        }
        bytes += (uint64_t)count;
    }
    if (ferror(file)) {
        fprintf(stderr, "read error while checking '%s'\n", argv[1]);
        fclose(file);
        return 1;
    }
    if (fclose(file) != 0) {
        fprintf(stderr, "close error for '%s'\n", argv[1]);
        return 1;
    }
    printf("file=%s\nbytes=%" PRIu64 "\nfnv1a64=%016" PRIx64 "\n", argv[1], bytes, hash);
    puts("note=non-cryptographic fingerprint; not a security guarantee");
    return 0;
}
