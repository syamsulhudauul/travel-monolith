package com.tabitravel.search;

import com.tabitravel.catalog.HotelAmenityEntity;
import com.tabitravel.catalog.HotelEntity;
import com.tabitravel.catalog.RatePlanEntity;
import com.tabitravel.catalog.RoomTypeEntity;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.jpa.domain.Specification;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class HotelSpecifications {

    private HotelSpecifications() {
    }

    public static Specification<HotelEntity> build(HotelSearchQuery query) {
        return (root, cq, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isTrue(root.get("active")));

            if (query.city() != null && !query.city().isBlank()) {
                predicates.add(cb.equal(
                        cb.lower(root.get("city")),
                        query.city().trim().toLowerCase(Locale.ROOT)
                ));
            }

            if (query.prefecture() != null && !query.prefecture().isBlank()) {
                predicates.add(cb.equal(
                        cb.lower(root.get("prefecture")),
                        query.prefecture().trim().toLowerCase(Locale.ROOT)
                ));
            }

            if (query.minRating() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("guestRating"), query.minRating()));
            }

            if (query.amenities() != null) {
                for (String amenity : query.amenities()) {
                    if (amenity != null && !amenity.isBlank()) {
                        Subquery<Integer> sub = cq.subquery(Integer.class);
                        Root<HotelAmenityEntity> ha = sub.from(HotelAmenityEntity.class);
                        sub.select(cb.literal(1));
                        sub.where(
                                cb.equal(ha.get("hotel"), root),
                                cb.equal(cb.upper(ha.get("id").get("amenityCode")), amenity.trim().toUpperCase(Locale.ROOT))
                        );
                        predicates.add(cb.exists(sub));
                    }
                }
            }

            if (query.cancellationType() != null && !query.cancellationType().isBlank()) {
                Subquery<Integer> sub = cq.subquery(Integer.class);
                Root<RoomTypeEntity> rt = sub.from(RoomTypeEntity.class);
                Join<RoomTypeEntity, RatePlanEntity> rp = rt.join("ratePlans");
                sub.select(cb.literal(1));
                sub.where(
                        cb.equal(rt.get("hotel"), root),
                        cb.isFalse(rt.get("labRoom")),
                        cb.equal(rp.get("cancellationType"), query.cancellationType().trim().toUpperCase(Locale.ROOT))
                );
                predicates.add(cb.exists(sub));
            }

            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }
}
