package fitting.user;

import com.fasterxml.jackson.annotation.JsonIgnore;

/** What the body endpoint receives and sends back. torso is the back length (base of the neck to the waist). */
public record BodyDto(Double height, Double weight, Double shoulder, Double waist, Double hip, Double leg, Double chest,
		Double arm, Double thigh, Double torso, BodyType type) {

	static final BodyDto EMPTY = new BodyDto(null, null, null, null, null, null, null, null, null, null, null);

	/** True when nothing at all was entered, not even the body type. Not part of the response. */
	@JsonIgnore
	public boolean isEmpty() {
		return EMPTY.equals(this);
	}
}
