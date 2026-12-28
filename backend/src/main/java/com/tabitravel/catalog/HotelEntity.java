package com.tabitravel.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.Objects;
import java.util.Set;

@Entity
@Table(name = "hotels")
public class HotelEntity {

    @Id
    @Column(name = "id", length = 64, nullable = false)
    private String id;

    @Column(name = "slug", length = 128, nullable = false, unique = true)
    private String slug;

    @Column(name = "name", length = 255, nullable = false)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT", nullable = false)
    private String description;

    @Column(name = "city", length = 100, nullable = false)
    private String city;

    @Column(name = "prefecture", length = 100, nullable = false)
    private String prefecture;

    @Column(name = "address", length = 255, nullable = false)
    private String address;

    @Column(name = "timezone", length = 64, nullable = false)
    private String timezone;

    @Column(name = "star_rating", nullable = false)
    private int starRating;

    @Column(name = "guest_rating", precision = 3, scale = 2, nullable = false)
    private BigDecimal guestRating;

    @Column(name = "review_count", nullable = false)
    private int reviewCount;

    @Column(name = "thumbnail_url", length = 512, nullable = false)
    private String thumbnailUrl;

    @Column(name = "images_json", columnDefinition = "TEXT", nullable = false)
    private String imagesJson;

    @Column(name = "highlights_json", columnDefinition = "TEXT", nullable = false)
    private String highlightsJson;

    @Column(name = "active", nullable = false)
    private boolean active;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @OneToMany(mappedBy = "hotel", fetch = FetchType.LAZY)
    private Set<HotelAmenityEntity> amenities = new LinkedHashSet<>();

    @OneToMany(mappedBy = "hotel", fetch = FetchType.LAZY)
    private Set<RoomTypeEntity> roomTypes = new LinkedHashSet<>();

    protected HotelEntity() {
    }

    public String getId() {
        return id;
    }

    public String getSlug() {
        return slug;
    }

    public String getName() {
        return name;
    }

    public String getDescription() {
        return description;
    }

    public String getCity() {
        return city;
    }

    public String getPrefecture() {
        return prefecture;
    }

    public String getAddress() {
        return address;
    }

    public String getTimezone() {
        return timezone;
    }

    public int getStarRating() {
        return starRating;
    }

    public BigDecimal getGuestRating() {
        return guestRating;
    }

    public int getReviewCount() {
        return reviewCount;
    }

    public String getThumbnailUrl() {
        return thumbnailUrl;
    }

    public String getImagesJson() {
        return imagesJson;
    }

    public String getHighlightsJson() {
        return highlightsJson;
    }

    public boolean isActive() {
        return active;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Set<HotelAmenityEntity> getAmenities() {
        return amenities;
    }

    public Set<RoomTypeEntity> getRoomTypes() {
        return roomTypes;
    }

    @Override
    public boolean equals(Object obj) {
        if (this == obj) {
            return true;
        }
        if (!(obj instanceof HotelEntity other)) {
            return false;
        }
        return id != null && id.equals(other.id);
    }

    @Override
    public int hashCode() {
        return Objects.hashCode(id);
    }
}
