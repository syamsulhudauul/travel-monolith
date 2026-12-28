package domain_test

import (
	"testing"

	"github.com/tabitravel/notification-worker/internal/domain"
)

func validEvent(eventType domain.EventType) domain.BookingEvent {
	return domain.BookingEvent{
		EventID:       "evt-1",
		EventType:     eventType,
		SchemaVersion: 1,
		OccurredAt:    "2026-12-28T11:00:00Z",
		BookingID:     "bkg-101",
		CorrelationID: "corr-101",
		Payload: domain.BookingPayload{
			BookingReference: "TRV-101",
			HotelName:        "Shinjuku Grand Ryokan",
			RoomTypeName:     "Deluxe Tatami Suite",
			GuestName:        "Ari Pratama",
			GuestEmail:       "ari@example.com",
			CheckIn:          "2027-01-10",
			CheckOut:         "2027-01-12",
			TotalAmount:      "49000.00",
			Currency:         "JPY",
		},
	}
}

func TestBookingEventValidate(t *testing.T) {
	tests := []struct {
		name    string
		mutate  func(*domain.BookingEvent)
		wantErr bool
	}{
		{name: "valid confirmed", mutate: func(*domain.BookingEvent) {}, wantErr: false},
		{name: "valid cancelled", mutate: func(e *domain.BookingEvent) { e.EventType = domain.EventBookingCancelled }, wantErr: false},
		{name: "valid hold expired", mutate: func(e *domain.BookingEvent) { e.EventType = domain.EventBookingHoldExpired }, wantErr: false},
		{name: "valid refunded", mutate: func(e *domain.BookingEvent) { e.EventType = domain.EventPaymentReconciliationRefunded }, wantErr: false},
		{name: "missing eventId", mutate: func(e *domain.BookingEvent) { e.EventID = "" }, wantErr: true},
		{name: "missing bookingId", mutate: func(e *domain.BookingEvent) { e.BookingID = " " }, wantErr: true},
		{name: "unsupported eventType", mutate: func(e *domain.BookingEvent) { e.EventType = "UNKNOWN" }, wantErr: true},
		{name: "unsupported schemaVersion", mutate: func(e *domain.BookingEvent) { e.SchemaVersion = 2 }, wantErr: true},
		{name: "invalid email", mutate: func(e *domain.BookingEvent) { e.Payload.GuestEmail = "invalid" }, wantErr: true},
	}

	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			ev := validEvent(domain.EventBookingConfirmed)
			tc.mutate(&ev)
			err := ev.Validate()
			if (err != nil) != tc.wantErr {
				t.Fatalf("Validate() error = %v, wantErr = %v", err, tc.wantErr)
			}
		})
	}
}

func TestShouldSuppress(t *testing.T) {
	confirmed := validEvent(domain.EventBookingConfirmed)
	if confirmed.ShouldSuppress(false) {
		t.Fatal("expected confirmation not suppressed when booking is not cancelled")
	}
	if !confirmed.ShouldSuppress(true) {
		t.Fatal("expected confirmation suppressed when booking was already cancelled")
	}

	cancelled := validEvent(domain.EventBookingCancelled)
	if cancelled.ShouldSuppress(true) {
		t.Fatal("expected cancellation not suppressed")
	}
}
