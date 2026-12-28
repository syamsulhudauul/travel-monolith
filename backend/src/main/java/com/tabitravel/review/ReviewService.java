package com.tabitravel.review;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ReviewService {

    private final ReviewRepository reviewRepository;

    public ReviewService(ReviewRepository reviewRepository) {
        this.reviewRepository = reviewRepository;
    }

    @Transactional(readOnly = true)
    public List<ReviewDto> getRecentReviews(String hotelId) {
        return reviewRepository.findByHotelIdOrderByStayedAtDescCreatedAtDesc(hotelId).stream()
                .map(r -> new ReviewDto(
                        r.getId(),
                        r.getGuestName(),
                        r.getRating(),
                        r.getTitle(),
                        r.getComment(),
                        r.getStayedAt(),
                        r.getCreatedAt()
                ))
                .toList();
    }
}
