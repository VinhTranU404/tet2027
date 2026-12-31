package vn.tet2027.locxuan.service;

import org.springframework.stereotype.Service;
import vn.tet2027.locxuan.dto.Dtos.PrizePoolDto;

import java.security.SecureRandom;
import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
public class PrizeService {

    public static final Set<String> VALID_ENVELOPE_WORDS = Set.of(
        "Phúc", "Lộc", "Thọ", "An", "Khang", "Tài", "Vượng", "Hỷ"
    );

    public record LixiPrize(int amount, int weight, String label) {}
    public record WheelSegment(int index, String label, int amount, int weight, boolean mystery) {}

    private static final List<String> COUPLETS = List.of(
        "Tài Lộc Vẹn Toàn",
        "An Khang Thịnh Vượng",
        "Vạn Sự Hanh Thông",
        "Đinh Mùi Đại Cát",
        "Phúc Thọ Song Toàn",
        "Tấn Tài Tấn Lộc",
        "Xuân Sang Đắc Lộc",
        "Bình An Vạn Dặm"
    );

    private static final List<String> WISHES = List.of(
        "Chúc bạn năm mới Đinh Mùi an khang thịnh vượng, tiền vào như nước, vạn sự hanh thông và cười thật tươi suốt 365 ngày!",
        "Xuân 2027 gõ cửa: Chúc gia đạo bình an, sức khỏe dồi dào, công việc thăng tiến như diều gặp gió, lộc phát quanh năm!",
        "Năm Con Dê chúc bạn hiền hòa như nắng xuân, vững vàng như núi, tài lộc rủng rỉnh và gặp toàn quý nhân phù trợ!",
        "Tân niên Đinh Mùi chúc vạn sự cát tường, tình duyên nở hoa, túi tiền đầy ắp và mỗi ngày đều trọn niềm vui bên người thương!",
        "Khai xuân rạng rỡ: Chúc mọi dự định 2027 sớm đơm hoa kết trái, sức khỏe bền bỉ, bình an ngập tràn từ đầu năm đến cuối năm!"
    );

    private static final List<LixiPrize> LIXI_PRIZES = List.of(
        new LixiPrize(10000, 20, "Lộc Khai Xuân"),
        new LixiPrize(20000, 22, "Lộc Bình An"),
        new LixiPrize(50000, 20, "Lộc May Mắn"),
        new LixiPrize(68686, 14, "Lộc Phát Đạt"),
        new LixiPrize(88888, 11, "Đại Phát Tài"),
        new LixiPrize(168000, 7, "Nhất Lộc Phát"),
        new LixiPrize(202700, 4, "Lộc Xuân 2027"),
        new LixiPrize(666666, 2, "Lộc Đại Phú Quý")
    );

    private static final List<WheelSegment> WHEEL_SEGMENTS = List.of(
        new WheelSegment(0, "10.000đ", 10000, 20, false),
        new WheelSegment(1, "50.000đ", 50000, 16, false),
        new WheelSegment(2, "39.000đ", 39000, 14, false),
        new WheelSegment(3, "88.888đ", 88888, 13, false),
        new WheelSegment(4, "20.000đ", 20000, 18, false),
        new WheelSegment(5, "168.000đ", 168000, 7, false),
        new WheelSegment(6, "Lì xì bí ẩn", 68686, 10, true),
        new WheelSegment(7, "666.666đ", 666666, 2, false)
    );

    private static final int[] MYSTERY_AMOUNTS = { 39000, 68686, 88888, 128000 };

    private final SecureRandom random = new SecureRandom();

    public LixiPrize rollLixiPrize(long maxAmount) {
        List<LixiPrize> eligible = LIXI_PRIZES.stream()
            .filter(p -> p.amount() <= maxAmount)
            .toList();
        if (eligible.isEmpty()) {
            int fallback = (int) Math.max(0L, Math.min(maxAmount, Integer.MAX_VALUE));
            return new LixiPrize(fallback, 1, fallback > 0 ? "Lộc Khai Xuân" : "Chúc Mừng Năm Mới");
        }
        int total = eligible.stream().mapToInt(LixiPrize::weight).sum();
        int r = random.nextInt(total);
        for (LixiPrize p : eligible) {
            r -= p.weight();
            if (r < 0) return p;
        }
        return eligible.get(0);
    }

    public List<WheelSegment> buildEffectiveWheelSegments(long maxAmount) {
        List<WheelSegment> eligibleBase = WHEEL_SEGMENTS.stream()
            .filter(s -> !s.mystery() && s.amount() <= maxAmount)
            .toList();
        boolean mysteryOk = hasMysteryUnder(maxAmount);

        List<WheelSegment> effective = new ArrayList<>(WHEEL_SEGMENTS.size());
        int fallbackIdx = 0;
        for (WheelSegment s : WHEEL_SEGMENTS) {
            if (s.mystery()) {
                if (mysteryOk) {
                    effective.add(s);
                    continue;
                }
            } else if (s.amount() <= maxAmount) {
                effective.add(s);
                continue;
            }

            if (!eligibleBase.isEmpty()) {
                WheelSegment rep = eligibleBase.get(fallbackIdx % eligibleBase.size());
                fallbackIdx++;
                effective.add(new WheelSegment(s.index(), rep.label(), rep.amount(), rep.weight(), false));
            } else {
                int cap = (int) Math.max(0L, Math.min(maxAmount, Integer.MAX_VALUE));
                effective.add(new WheelSegment(s.index(), formatVnd(cap), cap, 1, false));
            }
        }
        return effective;
    }

    public WheelSegment rollWheelSegment(long maxAmount) {
        List<WheelSegment> effective = buildEffectiveWheelSegments(maxAmount);
        int total = effective.stream().mapToInt(WheelSegment::weight).sum();
        int r = random.nextInt(total);
        for (WheelSegment s : effective) {
            r -= s.weight();
            if (r < 0) return s;
        }
        return effective.get(0);
    }

    public int resolveWheelAmount(WheelSegment segment, long maxAmount) {
        if (!segment.mystery()) {
            return (int) Math.max(0L, Math.min(segment.amount(), maxAmount));
        }
        List<Integer> allowed = Arrays.stream(MYSTERY_AMOUNTS)
            .filter(a -> a <= maxAmount)
            .boxed()
            .toList();
        if (allowed.isEmpty()) {
            return (int) Math.max(0L, Math.min(maxAmount, Integer.MAX_VALUE));
        }
        return allowed.get(random.nextInt(allowed.size()));
    }

    public PrizePoolDto buildPrizePool(long maxAmount) {
        List<LixiPrize> eligibleLixi = LIXI_PRIZES.stream()
            .filter(p -> p.amount() <= maxAmount)
            .toList();
        int lixiMin;
        int lixiMax;
        if (!eligibleLixi.isEmpty()) {
            lixiMin = eligibleLixi.stream().mapToInt(LixiPrize::amount).min().orElse(0);
            lixiMax = eligibleLixi.stream().mapToInt(LixiPrize::amount).max().orElse(0);
        } else {
            int cap = (int) Math.max(0L, Math.min(maxAmount, Integer.MAX_VALUE));
            lixiMin = cap;
            lixiMax = cap;
        }

        List<WheelSegment> effectiveWheel = buildEffectiveWheelSegments(maxAmount);
        List<String> wheelLabels = effectiveWheel.stream().map(WheelSegment::label).toList();
        List<Integer> allowedMystery = Arrays.stream(MYSTERY_AMOUNTS)
            .filter(a -> a <= maxAmount)
            .boxed()
            .toList();
        int mysteryMin = allowedMystery.isEmpty() ? 0 : allowedMystery.stream().mapToInt(Integer::intValue).min().orElse(0);
        int mysteryMax = allowedMystery.isEmpty() ? 0 : allowedMystery.stream().mapToInt(Integer::intValue).max().orElse(0);

        int wheelMax = effectiveWheel.stream()
            .mapToInt(s -> s.mystery() ? mysteryMax : s.amount())
            .max()
            .orElse(0);
        int topPrize = Math.max(lixiMax, wheelMax);

        return new PrizePoolDto(topPrize, lixiMin, lixiMax, wheelMax, mysteryMin, mysteryMax, wheelLabels);
    }

    private String formatVnd(int amount) {
        NumberFormat nf = NumberFormat.getInstance(Locale.of("vi", "VN"));
        return nf.format(amount) + "đ";
    }

    private boolean hasMysteryUnder(long maxAmount) {
        for (int amt : MYSTERY_AMOUNTS) {
            if (amt <= maxAmount) return true;
        }
        return false;
    }

    public String randomCouplet() {
        return COUPLETS.get(random.nextInt(COUPLETS.size()));
    }

    public String randomWish() {
        return WISHES.get(random.nextInt(WISHES.size()));
    }
}
