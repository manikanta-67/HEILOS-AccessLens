// Local image format and metadata-presence inspector. No file is uploaded or altered.
#include <algorithm>
#include <cstdint>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <string>
#include <vector>

struct ImageInfo { std::string format = "unknown"; std::uint32_t width = 0, height = 0; bool exif = false; };
static std::uint32_t be32(const std::vector<unsigned char>& b, std::size_t p) {
    return (std::uint32_t(b[p]) << 24) | (std::uint32_t(b[p+1]) << 16) | (std::uint32_t(b[p+2]) << 8) | b[p+3];
}
static ImageInfo inspect(const std::vector<unsigned char>& b) {
    ImageInfo info;
    const unsigned char png[8] = {137,80,78,71,13,10,26,10};
    if (b.size() >= 24 && std::equal(png, png + 8, b.begin())) {
        info.format = "PNG"; info.width = be32(b, 16); info.height = be32(b, 20); return info;
    }
    if (b.size() >= 4 && b[0] == 0xff && b[1] == 0xd8) {
        info.format = "JPEG";
        std::size_t p = 2;
        while (p + 4 <= b.size()) {
            if (b[p] != 0xff) { ++p; continue; }
            while (p < b.size() && b[p] == 0xff) ++p;
            if (p >= b.size()) break;
            unsigned char marker = b[p++];
            if (marker == 0xd9 || marker == 0xda) break;
            if (p + 2 > b.size()) break;
            std::uint16_t length = (std::uint16_t(b[p]) << 8) | b[p+1];
            if (length < 2 || p + length > b.size()) break;
            if (marker == 0xe1 && length >= 8 && b[p+2] == 'E' && b[p+3] == 'x' && b[p+4] == 'i' && b[p+5] == 'f' && b[p+6] == 0 && b[p+7] == 0) info.exif = true;
            const bool sof = (marker >= 0xc0 && marker <= 0xc3) || (marker >= 0xc5 && marker <= 0xc7) || (marker >= 0xc9 && marker <= 0xcb) || (marker >= 0xcd && marker <= 0xcf);
            if (sof && length >= 7) {
                info.height = (std::uint32_t(b[p+3]) << 8) | b[p+4];
                info.width = (std::uint32_t(b[p+5]) << 8) | b[p+6];
            }
            p += length;
        }
        return info;
    }
    if (b.size() >= 2 && b[0] == 'B' && b[1] == 'M') {
        info.format = "BMP";
        if (b.size() >= 26) {
            auto le32 = [&b](std::size_t p) { return std::uint32_t(b[p]) | (std::uint32_t(b[p+1])<<8) | (std::uint32_t(b[p+2])<<16) | (std::uint32_t(b[p+3])<<24); };
            info.width = le32(18); info.height = le32(22);
        }
    }
    return info;
}
int main(int argc, char** argv) {
    if (argc != 2) { std::cerr << "usage: accesslens-image-inspect <image-file>\n"; return 2; }
    std::ifstream in(argv[1], std::ios::binary);
    if (!in) { std::cerr << "cannot open image file\n"; return 2; }
    std::vector<unsigned char> bytes((std::istreambuf_iterator<char>(in)), {});
    if (bytes.empty()) { std::cerr << "image file is empty\n"; return 1; }
    const auto info = inspect(bytes);
    if (info.format == "unknown") { std::cerr << "unsupported or unrecognised image format\n"; return 1; }
    std::cout << "format=" << info.format << "\nbytes=" << bytes.size() << "\nwidth=" << info.width << "\nheight=" << info.height << "\n";
    std::cout << "exif_app1_segment=" << (info.exif ? "present" : "not detected") << "\n";
    std::cout << "privacy_note=metadata may reveal capture details; inspect and remove sensitive metadata before sharing.\n";
    return 0;
}
