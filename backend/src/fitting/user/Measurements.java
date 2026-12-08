package fitting.user;

import jakarta.persistence.Column;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.MappedSuperclass;

/** The columns of one set of body measurements, in cm (weight in kg). All optional. */
@MappedSuperclass
abstract class Measurements {

	private Double height;
	private Double weight;
	private Double shoulder;
	private Double waist;
	private Double hip;
	private Double leg;
	private Double chest;
	private Double arm;
	private Double thigh;
	private Double torso;

	@Enumerated(EnumType.STRING)
	@Column(name = "body_type", length = 10)
	private BodyType type;

	/** Replaces every value; null means "not entered". */
	public void replace(BodyDto values) {
		this.height = values.height();
		this.weight = values.weight();
		this.shoulder = values.shoulder();
		this.waist = values.waist();
		this.hip = values.hip();
		this.leg = values.leg();
		this.chest = values.chest();
		this.arm = values.arm();
		this.thigh = values.thigh();
		this.torso = values.torso();
		this.type = values.type();
	}

	public BodyDto toDto() {
		return new BodyDto(height, weight, shoulder, waist, hip, leg, chest, arm, thigh, torso, type);
	}
}
