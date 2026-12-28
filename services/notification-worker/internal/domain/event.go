package domain

import (
	"errors"
	"fmt"
	"strings"
)

// EventType identifies canonical booking lifecycle events emitted by the Java backend.
type EventType string

const (
	EventBookingConfirmed              EventType = "BOOKING_CONFIRMED"
	EventBookingCancelled              EventType = "BOOKING_CANCELLED"
	EventBookingHoldExpired            EventType = "BOOKING_HOLD_EXPIRED"
	EventPaymentReconciliationRefunded EventType = "PAYMENT_RECONCILIATION_REFUNDED"
)

// SupportedSchemaVersion is the only schema version supported by this worker.
const SupportedSchemaVersion = 1

// DeliveryStatus tracks the idempotency and delivery state of an event.
type DeliveryStatus string

const (
	StatusPending    DeliveryStatus = "PENDING"
	StatusSent       DeliveryStatus = "SENT"
	StatusFailed     DeliveryStatus = "FAILED"
	StatusReconciled DeliveryStatus = "RECONCILED"
)

// BookingEvent is the canonical Kafka event envelope from travel.booking.events.v1.
type BookingEvent struct {
	EventID       string         `json:"eventId"`
	EventType     EventType      `json:"eventType"`
	SchemaVersion int            `json:"schemaVersion"`
	OccurredAt    string         `json:"occurredAt"`
	BookingID     string         `json:"bookingId"`
	CorrelationID string         `json:"correlationId"`
	Payload       BookingPayload `json:"payload"`
}

// BookingPayload contains the guest and reservation details for notification rendering.
type BookingPayload struct {
	BookingReference string `json:"bookingReference"`
	HotelName        string `json:"hotelName"`
	RoomTypeName     string `json:"roomTypeName"`
	GuestName        string `json:"guestName"`
	GuestEmail       string `json:"guestEmail"`
	CheckIn          string `json:"checkIn"`
	CheckOut         string `json:"checkOut"`
	TotalAmount      string `json:"totalAmount"`
	Currency         string `json:"currency"`
	RefundAmount     string `json:"refundAmount,omitempty"`
}

// NotificationIntent is the normalized outbound notification request passed to providers.
type NotificationIntent struct {
	IdempotencyKey string
	BookingID      string
	CorrelationID  string
	EventType      EventType
	RecipientEmail string
	GuestName      string
	Subject        string
	Payload        BookingPayload
}

// Validate enforces required envelope fields, schema version, and recipient email.
func (e BookingEvent) Validate() error {
	var errs []string
	if strings.TrimSpace(e.EventID) == "" {
		errs = append(errs, "eventId is required")
	}
	if strings.TrimSpace(e.BookingID) == "" {
		errs = append(errs, "bookingId is required")
	}
	if !e.EventType.IsValid() {
		errs = append(errs, fmt.Sprintf("unsupported eventType %q", e.EventType))
	}
	if e.SchemaVersion != SupportedSchemaVersion {
		errs = append(errs, fmt.Sprintf("unsupported schemaVersion %d (want %d)", e.SchemaVersion, SupportedSchemaVersion))
	}
	email := strings.TrimSpace(e.Payload.GuestEmail)
	if email == "" || !strings.Contains(email, "@") {
		errs = append(errs, "payload.guestEmail must be a valid email address")
	}
	if len(errs) > 0 {
		return errors.New(strings.Join(errs, "; "))
	}
	return nil
}

// IsValid reports whether the EventType is one of the canonical TabiTravel event types.
func (t EventType) IsValid() bool {
	switch t {
	case EventBookingConfirmed,
		EventBookingCancelled,
		EventBookingHoldExpired,
		EventPaymentReconciliationRefunded:
		return true
	default:
		return false
	}
}

// ShouldSuppress enforces booking state ordering rules:
// if BOOKING_CANCELLED was already processed for a bookingId, a delayed BOOKING_CONFIRMED
// must be suppressed so the guest never receives a stale confirmation after cancellation.
func (e BookingEvent) ShouldSuppress(bookingAlreadyCancelled bool) bool {
	return bookingAlreadyCancelled && e.EventType == EventBookingConfirmed
}

// ToIntent builds a NotificationIntent from a validated BookingEvent.
func (e BookingEvent) ToIntent() NotificationIntent {
	return NotificationIntent{
		IdempotencyKey: e.EventID,
		BookingID:      e.BookingID,
		CorrelationID:  e.CorrelationID,
		EventType:      e.EventType,
		RecipientEmail: strings.TrimSpace(e.Payload.GuestEmail),
		GuestName:      strings.TrimSpace(e.Payload.GuestName),
		Subject:        buildSubject(e),
		Payload:        e.Payload,
	}
}

func buildSubject(e BookingEvent) string {
	ref := strings.TrimSpace(e.Payload.BookingReference)
	if ref == "" {
		ref = e.BookingID
	}
	switch e.EventType {
	case EventBookingConfirmed:
		return fmt.Sprintf("[TabiTravel] Booking Confirmed (%s)", ref)
	case EventBookingCancelled:
		return fmt.Sprintf("[TabiTravel] Booking Cancelled (%s)", ref)
	case EventBookingHoldExpired:
		return fmt.Sprintf("[TabiTravel] Booking Hold Expired (%s)", ref)
	case EventPaymentReconciliationRefunded:
		return fmt.Sprintf("[TabiTravel] Refund Processed (%s)", ref)
	default:
		return fmt.Sprintf("[TabiTravel] Booking Update (%s)", ref)
	}
}
